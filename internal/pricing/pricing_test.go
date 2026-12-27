package pricing

import (
	"math"
	"testing"

	"github.com/muhfaiizr/fusebox/internal/config"
)

func TestCatalogLookupAndCalculation(t *testing.T) {
	cat, err := NewCatalog(map[string]config.ModelRate{
		"custom-internal-llm": {
			InputPer1M:       1.00,
			OutputPer1M:      4.00,
			CachedInputPer1M: 0.25,
		},
	})
	if err != nil {
		t.Fatalf("NewCatalog failed: %v", err)
	}

	cases := []struct {
		model     string
		wantKnown bool
	}{
		{"gpt-4o", true},
		{"gpt-4o-2024-11-20", true},
		{"openai/gpt-4o-mini", true},
		{"claude-3-5-sonnet-20241022", true},
		{"claude-sonnet-4-20250514", true},
		{"models/gemini-2.5-flash", true},
		{"meta-llama/llama-3.3-70b-instruct:free", true},
		{"custom-internal-llm", true},
		{"totally-unknown-model-xyz", false},
	}

	for _, tc := range cases {
		_, ok := cat.Lookup(tc.model)
		if ok != tc.wantKnown {
			t.Errorf("Lookup(%q) known=%v, want %v", tc.model, ok, tc.wantKnown)
		}
	}

	// Free tier should cost $0 and still be marked known
	freeCost, freeKnown := cat.Calculate("meta-llama/llama-3.3-70b-instruct:free", 50_000, 10_000, 0)
	if !freeKnown || freeCost != 0 {
		t.Fatalf("expected free tier cost=0 known=true, got cost=%f known=%v", freeCost, freeKnown)
	}

	// Cached input math: 1M total input (400k cached @ $0.25/1M + 600k uncached @ $1.00/1M) + 250k output @ $4.00/1M
	// = $0.10 + $0.60 + $1.00 = $1.70
	cost, known := cat.Calculate("custom-internal-llm", 1_000_000, 250_000, 400_000)
	if !known || math.Abs(cost-1.70) > 1e-9 {
		t.Fatalf("expected cost=1.70 known=true, got cost=%f known=%v", cost, known)
	}
}
