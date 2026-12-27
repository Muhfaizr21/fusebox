package pricing

import (
	_ "embed"
	"encoding/json"
	"sort"
	"strings"

	"github.com/muhfaiizr/fusebox/internal/config"
)

//go:embed catalog.json
var rawCatalog []byte

type Catalog struct {
	rates      map[string]config.ModelRate
	sortedKeys []string // sorted longest-first for deterministic prefix matching
}

func NewCatalog(overrides map[string]config.ModelRate) (*Catalog, error) {
	base := make(map[string]config.ModelRate)
	if err := json.Unmarshal(rawCatalog, &base); err != nil {
		return nil, err
	}

	normalized := make(map[string]config.ModelRate, len(base)+len(overrides))
	for k, v := range base {
		normalized[normalizeModelName(k)] = v
	}
	for k, v := range overrides {
		normalized[normalizeModelName(k)] = v
	}

	keys := make([]string, 0, len(normalized))
	for k := range normalized {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		if len(keys[i]) != len(keys[j]) {
			return len(keys[i]) > len(keys[j])
		}
		return keys[i] < keys[j]
	})

	return &Catalog{
		rates:      normalized,
		sortedKeys: keys,
	}, nil
}

// Lookup finds the rate for a model name. Returns (rate, true) if matched, or (zero, false) if unknown.
func (c *Catalog) Lookup(model string) (config.ModelRate, bool) {
	norm := normalizeModelName(model)
	if norm == "" {
		return config.ModelRate{}, false
	}

	if strings.HasSuffix(norm, ":free") {
		return config.ModelRate{}, true
	}

	if rate, ok := c.rates[norm]; ok {
		return rate, true
	}

	// Strip vendor or API resource prefixes (e.g. "openai/gpt-4o-mini:free", "models/gemini-2.5-flash")
	stripped := stripVendorAndTag(norm)
	if rate, ok := c.rates[stripped]; ok {
		return rate, true
	}

	// Longest prefix match with snapshot boundary ('-' or ':')
	// e.g. "gpt-4o-2024-11-20" -> "gpt-4o", "claude-3-5-sonnet-20241022" -> "claude-3-5-sonnet"
	for _, key := range c.sortedKeys {
		if strings.HasPrefix(stripped, key) && len(stripped) > len(key) {
			sep := stripped[len(key)]
			if sep == '-' || sep == ':' || sep == '@' {
				return c.rates[key], true
			}
		}
	}

	return config.ModelRate{}, false
}

// Calculate computes cost in USD for non-cached input, cached input, and output tokens.
func (c *Catalog) Calculate(model string, inputTokens, outputTokens, cachedTokens int) (costUSD float64, known bool) {
	rate, ok := c.Lookup(model)
	if !ok {
		return 0, false
	}
	if inputTokens < 0 {
		inputTokens = 0
	}
	if outputTokens < 0 {
		outputTokens = 0
	}
	if cachedTokens < 0 {
		cachedTokens = 0
	}

	billableUncached := inputTokens - cachedTokens
	if billableUncached < 0 {
		billableUncached = 0
	}

	cachedRate := rate.CachedInputPer1M
	if cachedRate <= 0 {
		cachedRate = rate.InputPer1M
	}

	cost := (float64(billableUncached)/1_000_000.0)*rate.InputPer1M +
		(float64(cachedTokens)/1_000_000.0)*cachedRate +
		(float64(outputTokens)/1_000_000.0)*rate.OutputPer1M
	return cost, true
}

// EstimateInputCost computes pre-flight reservation cost for estimated input tokens.
func (c *Catalog) EstimateInputCost(model string, estInputTokens int) float64 {
	rate, ok := c.Lookup(model)
	if !ok || estInputTokens <= 0 {
		return 0
	}
	return (float64(estInputTokens) / 1_000_000.0) * rate.InputPer1M
}

func normalizeModelName(model string) string {
	return strings.ToLower(strings.TrimSpace(model))
}

func stripVendorAndTag(norm string) string {
	if idx := strings.LastIndex(norm, "/"); idx >= 0 && idx+1 < len(norm) {
		norm = norm[idx+1:]
	}
	if idx := strings.Index(norm, ":"); idx > 0 {
		tag := norm[idx+1:]
		if tag == "free" {
			return "__free_tier__"
		}
		norm = norm[:idx]
	}
	return norm
}
