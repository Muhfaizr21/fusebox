package proxy

import (
	"bytes"
	"errors"
	"io"
	"net"
	"net/http"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/muhfaiizr/fusebox/internal/alert"
	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/firewall"
	"github.com/muhfaiizr/fusebox/internal/pricing"
	"github.com/muhfaiizr/fusebox/internal/provider"
	"github.com/muhfaiizr/fusebox/internal/store"
)

const (
	maxSSELineBytes      = 256 * 1024
	maxJSONTapBytes      = 4 * 1024 * 1024
	statusClientCanceled = 499
)

var hopByHopHeaders = map[string]bool{
	"Connection":          true,
	"Keep-Alive":          true,
	"Proxy-Authenticate":  true,
	"Proxy-Authorization": true,
	"Te":                  true,
	"Trailers":            true,
	"Transfer-Encoding":   true,
	"Upgrade":             true,
}

type Handler struct {
	cfg      config.Config
	store    store.Store
	engine   *firewall.Engine
	catalog  *pricing.Catalog
	alerter  *alert.Dispatcher
	client   *http.Client
	adapters map[string]provider.Adapter
}

func NewHandler(
	cfg config.Config,
	st store.Store,
	eng *firewall.Engine,
	cat *pricing.Catalog,
	alerter *alert.Dispatcher,
) *Handler {
	transport := &http.Transport{
		Proxy: http.ProxyFromEnvironment,
		DialContext: (&net.Dialer{
			Timeout:   10 * time.Second,
			KeepAlive: 30 * time.Second,
		}).DialContext,
		MaxIdleConns:          128,
		MaxIdleConnsPerHost:   32,
		IdleConnTimeout:       90 * time.Second,
		TLSHandshakeTimeout:   10 * time.Second,
		ExpectContinueTimeout: 1 * time.Second,
		ResponseHeaderTimeout: time.Duration(cfg.Server.UpstreamTimeoutSeconds) * time.Second,
	}

	adapters := map[string]provider.Adapter{
		provider.OpenAI:     provider.NewOpenAIAdapter(cfg.Upstreams.OpenAI),
		provider.Anthropic:  provider.NewAnthropicAdapter(cfg.Upstreams.Anthropic),
		provider.Gemini:     provider.NewGeminiAdapter(cfg.Upstreams.Gemini),
		provider.OpenRouter: provider.NewOpenRouterAdapter(cfg.Upstreams.OpenRouter),
	}

	return &Handler{
		cfg:     cfg,
		store:   st,
		engine:  eng,
		catalog: cat,
		alerter: alerter,
		client: &http.Client{
			Transport: transport,
			CheckRedirect: func(*http.Request, []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
		adapters: adapters,
	}
}

func (h *Handler) ServeProvider(providerName string) http.Handler {
	adapter := h.adapters[providerName]
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		project := sanitizeTag(r.Header.Get("X-Fusebox-Project"), "default", 64)
		userID := sanitizeTag(r.Header.Get("X-Fusebox-User"), "", 128)

		var rawBody []byte
		if r.Body != nil {
			limited := http.MaxBytesReader(w, r.Body, h.cfg.Server.MaxBodyBytes)
			defer limited.Close()
			var err error
			rawBody, err = io.ReadAll(limited)
			if err != nil {
				var maxBytesErr *http.MaxBytesError
				if errors.As(err, &maxBytesErr) {
					msg := "fusebox: request body exceeds server.max_body_bytes limit"
					h.writeBlocked(w, adapter, start, provider.InspectedRequest{
						Provider:          providerName,
						SanitizedEndpoint: provider.SanitizeEndpoint(r.URL.Path, r.URL.RawQuery),
					}, project, userID, firewall.ReasonPayloadGuard, msg, 0, int(h.cfg.Server.MaxBodyBytes/4))
					return
				}
				http.Error(w, "failed to read request body", http.StatusBadRequest)
				return
			}
		}

		if hasTraversalSegment(r.URL.Path) {
			http.Error(w, "invalid path", http.StatusBadRequest)
			return
		}

		inspected, err := adapter.InspectRequest(r.Method, r.URL.Path, r.URL.RawQuery, rawBody, provider.InspectOptions{
			InjectStreamUsage: h.cfg.Firewall.InjectStreamUsage,
		})
		if err != nil {
			http.Error(w, "invalid provider request", http.StatusBadRequest)
			return
		}
		if hasTraversalSegment(inspected.ForwardPath) {
			http.Error(w, "invalid upstream path", http.StatusBadRequest)
			return
		}

		decision := h.engine.Evaluate(start, firewall.EvalInput{
			Provider:        providerName,
			Model:           inspected.Model,
			Project:         project,
			UserID:          userID,
			Endpoint:        inspected.SanitizedEndpoint,
			PromptHash:      inspected.PromptHash,
			CanonicalText:   inspected.CanonicalText,
			RawBodyBytes:    len(rawBody),
			TrackLoopAndCap: inspected.TrackLoopAndCap,
		})
		if h.alerter != nil && len(decision.Alerts) > 0 {
			h.alerter.Notify(start, decision.Alerts...)
		}

		if !decision.Allowed {
			h.writeBlocked(w, adapter, start, inspected, project, userID, decision.Reason, decision.Message, decision.RetryAfterSecond, decision.EstInputTokens)
			return
		}

		// Guarantee in-flight reservation release even on early return or panic
		committed := false
		defer func() {
			if !committed {
				h.engine.Commit(time.Now(), decision.Reservation, 0)
			}
		}()

		upstreamURL := adapter.UpstreamBase() + inspected.ForwardPath
		if inspected.ForwardRawQuery != "" {
			upstreamURL += "?" + inspected.ForwardRawQuery
		}

		upReq, err := http.NewRequestWithContext(r.Context(), r.Method, upstreamURL, bytes.NewReader(inspected.ForwardBody))
		if err != nil {
			http.Error(w, "failed to build upstream request", http.StatusInternalServerError)
			return
		}
		copyUpstreamRequestHeaders(upReq.Header, r.Header)

		resp, err := h.client.Do(upReq)
		if err != nil {
			statusCode := http.StatusBadGateway
			if errors.Is(err, r.Context().Err()) {
				statusCode = statusClientCanceled
			} else {
				http.Error(w, "fusebox: upstream request failed", statusCode)
			}
			committed = true
			h.engine.Commit(time.Now(), decision.Reservation, 0)
			h.recordCompleted(start, inspected, project, userID, statusCode, provider.UsageMetrics{
				Model: inspected.Model,
			}, 0)
			return
		}
		defer resp.Body.Close()

		copyDownstreamResponseHeaders(w.Header(), resp.Header)
		w.Header().Set("X-Fusebox-Blocked", "false")
		w.WriteHeader(resp.StatusCode)

		isSSE := strings.Contains(strings.ToLower(resp.Header.Get("Content-Type")), "text/event-stream")
		var metrics provider.UsageMetrics
		finalStatus := resp.StatusCode

		if isSSE {
			var clientCanceled bool
			metrics, clientCanceled = streamSSE(w, r, resp.Body, adapter.NewStreamObserver(inspected.Model))
			if clientCanceled && finalStatus < 400 {
				finalStatus = statusClientCanceled
			}
		} else {
			tapped, clientCanceled := streamAndTapBody(w, r, resp.Body, maxJSONTapBytes)
			if clientCanceled && finalStatus < 400 {
				finalStatus = statusClientCanceled
			}
			metrics = adapter.ParseJSONUsage(inspected.Model, tapped)
		}

		committed = true
		h.finalizeAccounting(start, inspected, project, userID, finalStatus, decision, metrics)
	})
}

func (h *Handler) writeBlocked(
	w http.ResponseWriter,
	adapter provider.Adapter,
	start time.Time,
	inspected provider.InspectedRequest,
	project, userID, reason, message string,
	retryAfterSec, estInputTokens int,
) {
	rec := store.RequestRecord{
		CreatedAt:     start.UnixMilli(),
		DayBucket:     store.DayBucketFor(start),
		Provider:      adapter.Name(),
		Model:         inspected.Model,
		Project:       project,
		UserID:        userID,
		Endpoint:      inspected.SanitizedEndpoint,
		PromptHash:    inspected.PromptHash,
		PromptPreview: store.SanitizePreview(inspected.PreviewText, h.cfg.Privacy.RedactPrompts),
		Stream:        inspected.Stream,
		Blocked:       true,
		BlockReason:   reason,
		StatusCode:    http.StatusTooManyRequests,
		InputTokens:   estInputTokens,
		OutputTokens:  0,
		UsageSource:   store.UsageEstimated,
		PricingKnown:  true,
		CostUSD:       0,
		LatencyMs:     time.Since(start).Milliseconds(),
	}
	_ = h.store.EnqueueRequest(rec)

	ct, payload := adapter.FormatBlockError(reason, message)
	w.Header().Set("Content-Type", ct)
	w.Header().Set("X-Fusebox-Blocked", "true")
	w.Header().Set("X-Fusebox-Reason", reason)
	if retryAfterSec > 0 {
		w.Header().Set("Retry-After", strconv.Itoa(retryAfterSec))
	}
	w.WriteHeader(http.StatusTooManyRequests)
	_, _ = w.Write(payload)
}

func (h *Handler) finalizeAccounting(
	start time.Time,
	inspected provider.InspectedRequest,
	project, userID string,
	statusCode int,
	decision firewall.Decision,
	metrics provider.UsageMetrics,
) {
	finalModel := metrics.Model
	if finalModel == "" {
		finalModel = inspected.Model
	}

	inTok := metrics.InputTokens
	outTok := metrics.OutputTokens
	cachedTok := metrics.CachedTokens
	usageSource := store.UsageNone

	billableAttempt := (statusCode >= 200 && statusCode < 300) || statusCode == statusClientCanceled
	if metrics.Exact {
		usageSource = store.UsageExact
	} else if billableAttempt && inspected.TrackLoopAndCap {
		inTok = decision.EstInputTokens
		if metrics.StreamedTextBytes > 0 {
			outTok = (metrics.StreamedTextBytes + 3) / 4
		}
		if inTok > 0 || outTok > 0 {
			usageSource = store.UsageEstimated
		}
	}

	costUSD := 0.0
	pricingKnown := true
	if billableAttempt && inspected.TrackLoopAndCap {
		costUSD, pricingKnown = h.catalog.Calculate(finalModel, inTok, outTok, cachedTok)
	}

	now := time.Now()
	alerts := h.engine.Commit(now, decision.Reservation, costUSD)
	if h.alerter != nil && len(alerts) > 0 {
		h.alerter.Notify(now, alerts...)
	}

	rec := store.RequestRecord{
		CreatedAt:     start.UnixMilli(),
		DayBucket:     store.DayBucketFor(start),
		Provider:      inspected.Provider,
		Model:         finalModel,
		Project:       project,
		UserID:        userID,
		Endpoint:      inspected.SanitizedEndpoint,
		PromptHash:    inspected.PromptHash,
		PromptPreview: store.SanitizePreview(inspected.PreviewText, h.cfg.Privacy.RedactPrompts),
		Stream:        inspected.Stream,
		Blocked:       false,
		BlockReason:   "",
		StatusCode:    statusCode,
		InputTokens:   inTok,
		OutputTokens:  outTok,
		CachedTokens:  cachedTok,
		UsageSource:   usageSource,
		PricingKnown:  pricingKnown,
		CostUSD:       costUSD,
		LatencyMs:     now.Sub(start).Milliseconds(),
	}
	if err := h.store.EnqueueRequest(rec); err != nil && h.cfg.Server.FailMode == config.FailClosed {
		// In fail_closed mode, trip kill switch if storage queue cannot accept accounting writes
		h.engine.SetKillSwitch(true)
	}
}

func (h *Handler) recordCompleted(
	start time.Time,
	inspected provider.InspectedRequest,
	project, userID string,
	statusCode int,
	metrics provider.UsageMetrics,
	estInTok int,
) {
	_ = h.store.EnqueueRequest(store.RequestRecord{
		CreatedAt:     start.UnixMilli(),
		DayBucket:     store.DayBucketFor(start),
		Provider:      inspected.Provider,
		Model:         metrics.Model,
		Project:       project,
		UserID:        userID,
		Endpoint:      inspected.SanitizedEndpoint,
		PromptHash:    inspected.PromptHash,
		PromptPreview: store.SanitizePreview(inspected.PreviewText, h.cfg.Privacy.RedactPrompts),
		Stream:        inspected.Stream,
		Blocked:       false,
		StatusCode:    statusCode,
		InputTokens:   estInTok,
		UsageSource:   store.UsageNone,
		PricingKnown:  true,
		LatencyMs:     time.Since(start).Milliseconds(),
	})
}

func copyUpstreamRequestHeaders(dst, src http.Header) {
	for k, vals := range src {
		ck := http.CanonicalHeaderKey(k)
		if hopByHopHeaders[ck] {
			continue
		}
		// Strip Accept-Encoding so Go Transport manages gzip transparently and gives us plain UTF-8 streams.
		// Strip internal X-Fusebox-* attribution headers before forwarding upstream.
		if ck == "Host" || ck == "Content-Length" || ck == "Accept-Encoding" || strings.HasPrefix(strings.ToLower(ck), "x-fusebox-") {
			continue
		}
		for _, v := range vals {
			dst.Add(ck, v)
		}
	}
}

func copyDownstreamResponseHeaders(dst, src http.Header) {
	for k, vals := range src {
		ck := http.CanonicalHeaderKey(k)
		if hopByHopHeaders[ck] || ck == "Content-Length" {
			continue
		}
		for _, v := range vals {
			dst.Add(ck, v)
		}
	}
}

func streamSSE(w http.ResponseWriter, r *http.Request, body io.Reader, obs provider.StreamObserver) (provider.UsageMetrics, bool) {
	flusher, canFlush := w.(http.Flusher)
	tap := &sseLineTap{observer: obs}

	buf := make([]byte, 32*1024)
	clientCanceled := false

	for {
		if r.Context().Err() != nil {
			clientCanceled = true
			break
		}
		n, readErr := body.Read(buf)
		if n > 0 {
			chunk := buf[:n]
			tap.Write(chunk)
			if _, writeErr := w.Write(chunk); writeErr != nil {
				clientCanceled = true
				break
			}
			if canFlush {
				flusher.Flush()
			}
		}
		if readErr != nil {
			if !errors.Is(readErr, io.EOF) && r.Context().Err() != nil {
				clientCanceled = true
			}
			break
		}
	}
	tap.Finish()
	return obs.Result(), clientCanceled
}

type sseLineTap struct {
	observer  provider.StreamObserver
	lineBuf   []byte
	overflow  bool
	eventType string
	dataLines [][]byte
}

func (t *sseLineTap) Write(p []byte) {
	for len(p) > 0 {
		idx := bytes.IndexByte(p, '\n')
		if idx < 0 {
			t.appendBytes(p)
			return
		}
		t.appendBytes(p[:idx])
		t.processLine()
		p = p[idx+1:]
	}
}

func (t *sseLineTap) appendBytes(b []byte) {
	if t.overflow {
		return
	}
	if len(t.lineBuf)+len(b) > maxSSELineBytes {
		t.overflow = true
		t.lineBuf = t.lineBuf[:0]
		return
	}
	t.lineBuf = append(t.lineBuf, b...)
}

func (t *sseLineTap) processLine() {
	if t.overflow {
		t.overflow = false
		t.lineBuf = t.lineBuf[:0]
		return
	}
	line := bytes.TrimSuffix(t.lineBuf, []byte{'\r'})
	if len(line) == 0 {
		t.dispatchEvent()
		t.lineBuf = t.lineBuf[:0]
		return
	}

	if bytes.HasPrefix(line, []byte("event:")) {
		t.eventType = strings.TrimSpace(string(line[len("event:"):]))
	} else if bytes.HasPrefix(line, []byte("data:")) {
		raw := bytes.TrimSpace(line[len("data:"):])
		cp := make([]byte, len(raw))
		copy(cp, raw)
		t.dataLines = append(t.dataLines, cp)
	}
	t.lineBuf = t.lineBuf[:0]
}

func (t *sseLineTap) dispatchEvent() {
	if len(t.dataLines) == 0 {
		t.eventType = ""
		return
	}
	joined := bytes.Join(t.dataLines, []byte{'\n'})
	t.observer.OnSSEData(t.eventType, joined)
	t.dataLines = t.dataLines[:0]
	t.eventType = ""
}

func (t *sseLineTap) Finish() {
	if len(t.lineBuf) > 0 && !t.overflow {
		t.processLine()
	}
	t.dispatchEvent()
}

func streamAndTapBody(w http.ResponseWriter, r *http.Request, body io.Reader, maxTap int) ([]byte, bool) {
	flusher, canFlush := w.(http.Flusher)
	var tapped bytes.Buffer
	buf := make([]byte, 32*1024)
	clientCanceled := false

	for {
		if r.Context().Err() != nil {
			clientCanceled = true
			break
		}
		n, readErr := body.Read(buf)
		if n > 0 {
			chunk := buf[:n]
			if tapped.Len() < maxTap {
				rem := maxTap - tapped.Len()
				if rem > len(chunk) {
					rem = len(chunk)
				}
				tapped.Write(chunk[:rem])
			}
			if _, writeErr := w.Write(chunk); writeErr != nil {
				clientCanceled = true
				break
			}
			if canFlush {
				flusher.Flush()
			}
		}
		if readErr != nil {
			if !errors.Is(readErr, io.EOF) && r.Context().Err() != nil {
				clientCanceled = true
			}
			break
		}
	}
	return tapped.Bytes(), clientCanceled
}

func hasTraversalSegment(rawPath string) bool {
	if strings.Contains(rawPath, "..") {
		for _, seg := range strings.Split(rawPath, "/") {
			if seg == ".." {
				return true
			}
		}
	}
	cleaned := path.Clean("/" + rawPath)
	return strings.Contains(cleaned, "/../") || strings.HasSuffix(cleaned, "/..")
}

func sanitizeTag(raw, fallback string, maxLen int) string {
	s := strings.TrimSpace(raw)
	if s == "" {
		return fallback
	}
	var sb strings.Builder
	for i := 0; i < len(s) && sb.Len() < maxLen; i++ {
		c := s[i]
		if (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '-' || c == '_' || c == '.' || c == ':' || c == '@' {
			sb.WriteByte(c)
		}
	}
	if sb.Len() == 0 {
		return fallback
	}
	return sb.String()
}
