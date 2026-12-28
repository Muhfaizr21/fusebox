package server

import (
	"math"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

// authFailureLimiter tracks failed admin authentication attempts per client IP
// inside a sliding window to slow down brute-force token guessing.
type authFailureLimiter struct {
	mu       sync.Mutex
	maxFails int
	window   time.Duration
	entries  map[string][]time.Time
	ops      uint64
}

func newAuthFailureLimiter(maxFails int, window time.Duration) *authFailureLimiter {
	return &authFailureLimiter{
		maxFails: maxFails,
		window:   window,
		entries:  make(map[string][]time.Time),
	}
}

// Allow returns (true, 0) if the IP has not exceeded maxFails inside the window.
func (l *authFailureLimiter) Allow(now time.Time, ip string) (bool, int) {
	l.mu.Lock()
	defer l.mu.Unlock()

	l.ops++
	if l.ops%64 == 0 || len(l.entries) > 512 {
		cutoff := now.Add(-l.window)
		for k, ts := range l.entries {
			pruned := pruneTimestamps(ts, cutoff)
			if len(pruned) == 0 {
				delete(l.entries, k)
			} else {
				l.entries[k] = pruned
			}
		}
	}

	ts := pruneTimestamps(l.entries[ip], now.Add(-l.window))
	if len(ts) == 0 {
		delete(l.entries, ip)
		return true, 0
	}
	l.entries[ip] = ts
	if len(ts) >= l.maxFails {
		retry := int(math.Ceil(ts[0].Add(l.window).Sub(now).Seconds()))
		if retry < 1 {
			retry = 1
		}
		return false, retry
	}
	return true, 0
}

func (l *authFailureLimiter) RecordFailure(now time.Time, ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	ts := pruneTimestamps(l.entries[ip], now.Add(-l.window))
	l.entries[ip] = append(ts, now)
}

func (l *authFailureLimiter) Reset(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.entries, ip)
}

func pruneTimestamps(ts []time.Time, cutoff time.Time) []time.Time {
	n := 0
	for _, t := range ts {
		if !t.Before(cutoff) {
			ts[n] = t
			n++
		}
	}
	return ts[:n]
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr))
	if err == nil && host != "" {
		return host
	}
	return strings.TrimSpace(r.RemoteAddr)
}
