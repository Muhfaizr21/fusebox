package firewall

import (
	"math"
	"sort"
	"sync"
	"time"

	"github.com/muhfaiizr/fusebox/internal/config"
)

type CooldownInfo struct {
	Scope            string `json:"scope"`
	Provider         string `json:"provider"`
	Model            string `json:"model"`
	Project          string `json:"project"`
	UserID           string `json:"user_id"`
	PromptHash       string `json:"prompt_hash"`
	RemainingSeconds int    `json:"remaining_seconds"`
	ExpiresAtMs      int64  `json:"expires_at_ms"`
	HitCount         int    `json:"hit_count"`
}

type loopMeta struct {
	Provider   string
	Model      string
	Project    string
	UserID     string
	PromptHash string
}

type loopEntry struct {
	meta          loopMeta
	timestamps    []time.Time
	cooldownUntil time.Time
	hitCount      int
	lastSeen      time.Time
}

type LoopDetector struct {
	mu      sync.Mutex
	cfg     config.LoopDetectionConfig
	entries map[string]*loopEntry
	ops     uint64
}

func NewLoopDetector(cfg config.LoopDetectionConfig) *LoopDetector {
	return &LoopDetector{
		cfg:     cfg,
		entries: make(map[string]*loopEntry),
	}
}

type LoopResult struct {
	Allowed          bool
	TrippedNow       bool
	RetryAfterSecond int
	RecentCount      int
}

func (d *LoopDetector) Check(now time.Time, key string, meta loopMeta) LoopResult {
	if !d.cfg.Enabled {
		return LoopResult{Allowed: true}
	}

	window := time.Duration(d.cfg.WindowSeconds) * time.Second
	cooldown := time.Duration(d.cfg.CooldownSeconds) * time.Second

	d.mu.Lock()
	defer d.mu.Unlock()

	d.ops++
	if d.ops%64 == 0 || len(d.entries) > 512 {
		d.evictStaleLocked(now, window, cooldown)
	}

	entry, exists := d.entries[key]
	if !exists {
		d.entries[key] = &loopEntry{
			meta:       meta,
			timestamps: []time.Time{now},
			hitCount:   1,
			lastSeen:   now,
		}
		return LoopResult{Allowed: true, RecentCount: 1}
	}

	entry.lastSeen = now

	// Already in active cooldown
	if now.Before(entry.cooldownUntil) {
		entry.hitCount++
		rem := int(math.Ceil(entry.cooldownUntil.Sub(now).Seconds()))
		if rem < 1 {
			rem = 1
		}
		return LoopResult{
			Allowed:          false,
			TrippedNow:       false,
			RetryAfterSecond: rem,
			RecentCount:      entry.hitCount,
		}
	}

	// Prune timestamps outside sliding window
	cutoff := now.Add(-window)
	validIdx := 0
	for _, ts := range entry.timestamps {
		if !ts.Before(cutoff) {
			entry.timestamps[validIdx] = ts
			validIdx++
		}
	}
	entry.timestamps = entry.timestamps[:validIdx]

	if len(entry.timestamps) >= d.cfg.MaxIdenticalRequests {
		entry.cooldownUntil = now.Add(cooldown)
		entry.hitCount = len(entry.timestamps) + 1
		return LoopResult{
			Allowed:          false,
			TrippedNow:       true,
			RetryAfterSecond: d.cfg.CooldownSeconds,
			RecentCount:      entry.hitCount,
		}
	}

	entry.timestamps = append(entry.timestamps, now)
	entry.hitCount = len(entry.timestamps)
	return LoopResult{
		Allowed:     true,
		RecentCount: len(entry.timestamps),
	}
}

func (d *LoopDetector) ActiveCooldowns(now time.Time) []CooldownInfo {
	d.mu.Lock()
	defer d.mu.Unlock()

	out := make([]CooldownInfo, 0)
	for scope, e := range d.entries {
		if now.Before(e.cooldownUntil) {
			rem := int(math.Ceil(e.cooldownUntil.Sub(now).Seconds()))
			if rem < 1 {
				rem = 1
			}
			out = append(out, CooldownInfo{
				Scope:            scope,
				Provider:         e.meta.Provider,
				Model:            e.meta.Model,
				Project:          e.meta.Project,
				UserID:           e.meta.UserID,
				PromptHash:       e.meta.PromptHash,
				RemainingSeconds: rem,
				ExpiresAtMs:      e.cooldownUntil.UnixMilli(),
				HitCount:         e.hitCount,
			})
		}
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].ExpiresAtMs > out[j].ExpiresAtMs
	})
	return out
}

func (d *LoopDetector) ClearCooldowns() int {
	d.mu.Lock()
	defer d.mu.Unlock()
	cleared := len(d.entries)
	d.entries = make(map[string]*loopEntry)
	return cleared
}

func (d *LoopDetector) evictStaleLocked(now time.Time, window, cooldown time.Duration) {
	maxIdle := window
	if cooldown > maxIdle {
		maxIdle = cooldown
	}
	cutoff := now.Add(-maxIdle - 5*time.Second)
	for k, e := range d.entries {
		if !now.Before(e.cooldownUntil) && e.lastSeen.Before(cutoff) {
			delete(d.entries, k)
		}
	}
}
