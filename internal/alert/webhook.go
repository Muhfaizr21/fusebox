package alert

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
	"github.com/muhfaiizr/fusebox/internal/firewall"
	"github.com/muhfaiizr/fusebox/internal/store"
)

type Dispatcher struct {
	cfg    config.AlertsConfig
	store  store.Store
	client *http.Client

	mu       sync.Mutex
	lastSent map[string]time.Time

	jobs   chan firewall.AlertSignal
	stopCh chan struct{}
	wg     sync.WaitGroup
	closed atomic.Bool
}

func NewDispatcher(cfg config.AlertsConfig, st store.Store) *Dispatcher {
	dialer := &net.Dialer{Timeout: 4 * time.Second}
	transport := &http.Transport{
		DialContext: func(ctx context.Context, network, addr string) (net.Conn, error) {
			if cfg.AllowPrivateWebhooks {
				return dialer.DialContext(ctx, network, addr)
			}
			host, port, err := net.SplitHostPort(addr)
			if err != nil {
				return nil, err
			}
			ips, err := net.DefaultResolver.LookupIPAddr(ctx, host)
			if err != nil {
				return nil, err
			}
			for _, ipAddr := range ips {
				if isBlockedWebhookIP(ipAddr.IP) {
					return nil, fmt.Errorf("webhook target IP %s blocked by SSRF policy", ipAddr.IP.String())
				}
			}
			if len(ips) == 0 {
				return nil, fmt.Errorf("no IP resolved for webhook host %q", host)
			}
			return dialer.DialContext(ctx, network, net.JoinHostPort(ips[0].IP.String(), port))
		},
	}

	d := &Dispatcher{
		cfg:   cfg,
		store: st,
		client: &http.Client{
			Timeout:   6 * time.Second,
			Transport: transport,
			CheckRedirect: func(req *http.Request, via []*http.Request) error {
				return http.ErrUseLastResponse
			},
		},
		lastSent: make(map[string]time.Time),
		jobs:     make(chan firewall.AlertSignal, 256),
		stopCh:   make(chan struct{}),
	}
	d.wg.Add(1)
	go d.worker()
	return d
}

func (d *Dispatcher) Notify(now time.Time, signals ...firewall.AlertSignal) {
	if len(signals) == 0 || d.closed.Load() {
		return
	}
	cooldown := time.Duration(d.cfg.CooldownSeconds) * time.Second

	for _, sig := range signals {
		if sig.DedupKey != "" && cooldown > 0 {
			d.mu.Lock()
			last, exists := d.lastSent[sig.DedupKey]
			if exists && now.Sub(last) < cooldown {
				d.mu.Unlock()
				continue
			}
			d.lastSent[sig.DedupKey] = now
			if len(d.lastSent) > 1024 {
				for k, ts := range d.lastSent {
					if now.Sub(ts) >= cooldown {
						delete(d.lastSent, k)
					}
				}
			}
			d.mu.Unlock()
		}

		select {
		case d.jobs <- sig:
		default:
			// Drop if alert queue is saturated so proxy traffic never stalls
		}
	}
}

func (d *Dispatcher) worker() {
	defer d.wg.Done()
	for {
		select {
		case sig := <-d.jobs:
			d.process(sig)
		case <-d.stopCh:
			for {
				select {
				case sig := <-d.jobs:
					d.process(sig)
				default:
					return
				}
			}
		}
	}
}

func (d *Dispatcher) process(sig firewall.AlertSignal) {
	delivered := false
	webhookURL := strings.TrimSpace(d.cfg.WebhookURL)
	if webhookURL != "" {
		delivered = d.sendWebhook(webhookURL, sig)
	}
	if d.store != nil {
		ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		_ = d.store.RecordAlert(ctx, store.AlertRecord{
			CreatedAt: time.Now().UnixMilli(),
			Level:     sig.Level,
			EventType: sig.EventType,
			Message:   sig.Message,
			Delivered: delivered,
		})
		cancel()
	}
}

func (d *Dispatcher) sendWebhook(rawURL string, sig firewall.AlertSignal) bool {
	formatted := fmt.Sprintf("[%s] %s", strings.ToUpper(sig.Level), sig.Message)

	payload := map[string]any{
		"source":       "fusebox",
		"level":        sig.Level,
		"event_type":   sig.EventType,
		"message":      sig.Message,
		"text":         formatted, // Slack / Telegram / Mattermost compatible
		"content":      formatted, // Discord compatible
		"timestamp_ms": time.Now().UnixMilli(),
	}

	if u, err := url.Parse(rawURL); err == nil {
		if chatID := u.Query().Get("chat_id"); chatID != "" {
			payload["chat_id"] = chatID
		}
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return false
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, rawURL, bytes.NewReader(body))
	if err != nil {
		return false
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("User-Agent", "fusebox-firewall/0.1")

	resp, err := d.client.Do(req)
	if err != nil {
		return false
	}
	defer resp.Body.Close()
	return resp.StatusCode >= 200 && resp.StatusCode < 300
}

func (d *Dispatcher) Close() {
	if !d.closed.CompareAndSwap(false, true) {
		return
	}
	close(d.stopCh)
	d.wg.Wait()
}

func isBlockedWebhookIP(ip net.IP) bool {
	if ip == nil {
		return true
	}
	return ip.IsLoopback() ||
		ip.IsPrivate() ||
		ip.IsLinkLocalUnicast() ||
		ip.IsLinkLocalMulticast() ||
		ip.IsUnspecified()
}
