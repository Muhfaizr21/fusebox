package firewall

import "unicode/utf8"

// EstimateTokens performs a fast O(N) heuristic token count suitable for <1ms pre-flight checks.
// ASCII characters average ~3.8 chars/token in BPE tokenizers; non-ASCII runes (CJK, symbols)
// frequently map to 1-2 tokens per rune.
func EstimateTokens(text string) int {
	if len(text) == 0 {
		return 0
	}

	asciiCount := 0
	nonASCIIRunes := 0

	for i := 0; i < len(text); {
		b := text[i]
		if b < utf8.RuneSelf {
			asciiCount++
			i++
			continue
		}
		_, size := utf8.DecodeRuneInString(text[i:])
		nonASCIIRunes++
		i += size
	}

	// ceil(asciiCount / 3.75) => (asciiCount*4 + 14) / 15
	asciiTokens := (asciiCount*4 + 14) / 15
	nonASCIITokens := (nonASCIIRunes*3 + 1) / 2
	total := asciiTokens + nonASCIITokens
	if total == 0 {
		return 1
	}
	return total
}
