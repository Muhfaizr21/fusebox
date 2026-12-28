package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	_ "modernc.org/sqlite"
)

var ErrQueueFull = errors.New("sqlite async write queue is full")

type SQLiteStore struct {
	writer *sql.DB
	reader *sql.DB

	queue      chan RequestRecord
	flushReqCh chan chan error
	stopCh     chan struct{}
	wg         sync.WaitGroup
	closed     atomic.Bool
	queueDrops atomic.Int64
}

const schemaSQL = `
CREATE TABLE IF NOT EXISTS system_state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,
    day_bucket TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    project TEXT NOT NULL,
    user_id TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    prompt_hash TEXT NOT NULL,
    prompt_preview TEXT NOT NULL,
    stream INTEGER NOT NULL,
    blocked INTEGER NOT NULL,
    block_reason TEXT NOT NULL,
    status_code INTEGER NOT NULL,
    input_tokens INTEGER NOT NULL,
    output_tokens INTEGER NOT NULL,
    cached_tokens INTEGER NOT NULL,
    usage_source TEXT NOT NULL,
    pricing_known INTEGER NOT NULL,
    cost_usd REAL NOT NULL,
    latency_ms INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_requests_day ON requests(day_bucket);
CREATE INDEX IF NOT EXISTS idx_requests_created ON requests(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_requests_project_day ON requests(day_bucket, project);

CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at INTEGER NOT NULL,
    level TEXT NOT NULL,
    event_type TEXT NOT NULL,
    message TEXT NOT NULL,
    delivered INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_alerts_created ON alerts(created_at DESC);
`

func NewSQLiteStore(dbPath string, queueSize int) (*SQLiteStore, error) {
	if queueSize <= 0 {
		queueSize = 4096
	}
	if dbPath != ":memory:" {
		if err := os.MkdirAll(filepath.Dir(dbPath), 0o700); err != nil {
			return nil, fmt.Errorf("create data dir: %w", err)
		}
	}

	dsn := dbPath
	if dbPath != ":memory:" {
		dsn = fmt.Sprintf("file:%s?_pragma=busy_timeout(5000)&_pragma=journal_mode(WAL)&_pragma=synchronous(NORMAL)&_pragma=foreign_keys(1)", filepath.ToSlash(dbPath))
	}

	writer, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite writer: %w", err)
	}
	writer.SetMaxOpenConns(1)
	writer.SetMaxIdleConns(1)

	if _, err := writer.Exec(schemaSQL); err != nil {
		_ = writer.Close()
		return nil, fmt.Errorf("apply sqlite schema: %w", err)
	}

	var reader *sql.DB
	if dbPath == ":memory:" {
		reader = writer
	} else {
		reader, err = sql.Open("sqlite", dsn)
		if err != nil {
			_ = writer.Close()
			return nil, fmt.Errorf("open sqlite reader: %w", err)
		}
		reader.SetMaxOpenConns(4)
		reader.SetMaxIdleConns(4)
	}

	s := &SQLiteStore{
		writer:     writer,
		reader:     reader,
		queue:      make(chan RequestRecord, queueSize),
		flushReqCh: make(chan chan error),
		stopCh:     make(chan struct{}),
	}
	s.wg.Add(1)
	go s.runWriterLoop()
	return s, nil
}

func (s *SQLiteStore) runWriterLoop() {
	defer s.wg.Done()
	ticker := time.NewTicker(40 * time.Millisecond)
	defer ticker.Stop()

	batch := make([]RequestRecord, 0, 64)
	flushBatch := func() error {
		if len(batch) == 0 {
			return nil
		}
		err := s.insertBatch(context.Background(), batch)
		batch = batch[:0]
		return err
	}

	for {
		select {
		case rec := <-s.queue:
			batch = append(batch, rec)
			if len(batch) >= 64 {
				_ = flushBatch()
			}
		case <-ticker.C:
			_ = flushBatch()
		case replyCh := <-s.flushReqCh:
		drainFlush:
			for {
				select {
				case rec := <-s.queue:
					batch = append(batch, rec)
				default:
					replyCh <- flushBatch()
					break drainFlush
				}
			}
		case <-s.stopCh:
			for {
				select {
				case rec := <-s.queue:
					batch = append(batch, rec)
				default:
					_ = flushBatch()
					return
				}
			}
		}
	}
}

func (s *SQLiteStore) insertBatch(ctx context.Context, batch []RequestRecord) error {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	stmt, err := tx.PrepareContext(ctx, `
		INSERT INTO requests (
			created_at, day_bucket, provider, model, project, user_id, endpoint,
			prompt_hash, prompt_preview, stream, blocked, block_reason, status_code,
			input_tokens, output_tokens, cached_tokens, usage_source, pricing_known,
			cost_usd, latency_ms
		) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
	`)
	if err != nil {
		_ = tx.Rollback()
		return err
	}
	defer stmt.Close()

	for _, r := range batch {
		createdAt := r.CreatedAt
		if createdAt == 0 {
			createdAt = time.Now().UnixMilli()
		}
		dayBucket := r.DayBucket
		if dayBucket == "" {
			dayBucket = DayBucketFor(time.UnixMilli(createdAt))
		}
		if r.UsageSource == "" {
			r.UsageSource = UsageNone
		}
		if _, err := stmt.ExecContext(
			ctx,
			createdAt, dayBucket, r.Provider, r.Model, r.Project, r.UserID, r.Endpoint,
			r.PromptHash, r.PromptPreview, boolToInt(r.Stream), boolToInt(r.Blocked),
			r.BlockReason, r.StatusCode, r.InputTokens, r.OutputTokens, r.CachedTokens,
			r.UsageSource, boolToInt(r.PricingKnown), r.CostUSD, r.LatencyMs,
		); err != nil {
			_ = tx.Rollback()
			return err
		}
	}
	return tx.Commit()
}

func (s *SQLiteStore) EnqueueRequest(rec RequestRecord) error {
	if s.closed.Load() {
		return errors.New("store closed")
	}
	select {
	case s.queue <- rec:
		return nil
	default:
		s.queueDrops.Add(1)
		return ErrQueueFull
	}
}

func (s *SQLiteStore) Flush(ctx context.Context) error {
	if s.closed.Load() {
		return nil
	}
	reply := make(chan error, 1)
	select {
	case s.flushReqCh <- reply:
	case <-ctx.Done():
		return ctx.Err()
	}
	select {
	case err := <-reply:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

func (s *SQLiteStore) GetKillSwitch(ctx context.Context) (bool, error) {
	var val string
	err := s.reader.QueryRowContext(ctx, `SELECT value FROM system_state WHERE key = 'kill_switch'`).Scan(&val)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return val == "true" || val == "1", nil
}

func (s *SQLiteStore) SetKillSwitch(ctx context.Context, active bool) error {
	val := "false"
	if active {
		val = "true"
	}
	_, err := s.writer.ExecContext(ctx, `
		INSERT INTO system_state (key, value, updated_at)
		VALUES ('kill_switch', ?, ?)
		ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
	`, val, time.Now().UnixMilli())
	return err
}

func (s *SQLiteStore) RecordAlert(ctx context.Context, rec AlertRecord) error {
	ts := rec.CreatedAt
	if ts == 0 {
		ts = time.Now().UnixMilli()
	}
	_, err := s.writer.ExecContext(ctx, `
		INSERT INTO alerts (created_at, level, event_type, message, delivered)
		VALUES (?, ?, ?, ?, ?)
	`, ts, rec.Level, rec.EventType, rec.Message, boolToInt(rec.Delivered))
	return err
}

func (s *SQLiteStore) LoadDayTotals(ctx context.Context, dayBucket string) (DayTotals, error) {
	out := DayTotals{
		DayBucket: dayBucket,
		ByProject: map[string]float64{},
		ByUser:    map[string]float64{},
		ByModel:   map[string]float64{},
	}

	err := s.reader.QueryRowContext(ctx, `
		SELECT
			COALESCE(SUM(cost_usd), 0),
			COUNT(*),
			COALESCE(SUM(CASE WHEN blocked = 1 THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN blocked = 0 AND status_code >= 400 THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(CASE WHEN blocked = 0 AND pricing_known = 0 THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(input_tokens), 0),
			COALESCE(SUM(output_tokens), 0)
		FROM requests
		WHERE day_bucket = ?
	`, dayBucket).Scan(
		&out.TotalCostUSD,
		&out.TotalRequests,
		&out.BlockedCount,
		&out.ErrorCount,
		&out.UnpricedCount,
		&out.InputTokens,
		&out.OutputTokens,
	)
	if err != nil {
		return out, err
	}

	if err := s.fillGroupMap(ctx, `SELECT project, COALESCE(SUM(cost_usd), 0) FROM requests WHERE day_bucket = ? AND project != '' GROUP BY project`, dayBucket, out.ByProject); err != nil {
		return out, err
	}
	if err := s.fillGroupMap(ctx, `SELECT user_id, COALESCE(SUM(cost_usd), 0) FROM requests WHERE day_bucket = ? AND user_id != '' GROUP BY user_id`, dayBucket, out.ByUser); err != nil {
		return out, err
	}
	if err := s.fillGroupMap(ctx, `SELECT model, COALESCE(SUM(cost_usd), 0) FROM requests WHERE day_bucket = ? AND model != '' GROUP BY model`, dayBucket, out.ByModel); err != nil {
		return out, err
	}

	return out, nil
}

func (s *SQLiteStore) fillGroupMap(ctx context.Context, query, dayBucket string, dst map[string]float64) error {
	rows, err := s.reader.QueryContext(ctx, query, dayBucket)
	if err != nil {
		return err
	}
	defer rows.Close()
	for rows.Next() {
		var k string
		var v float64
		if err := rows.Scan(&k, &v); err != nil {
			return err
		}
		dst[k] = v
	}
	return rows.Err()
}

func (s *SQLiteStore) GetDashboardSnapshot(ctx context.Context, now time.Time) (DashboardSnapshot, error) {
	dayBucket := DayBucketFor(now)
	totals, err := s.LoadDayTotals(ctx, dayBucket)
	if err != nil {
		return DashboardSnapshot{}, err
	}

	byModel, err := s.queryBreakdown(ctx, "model", dayBucket)
	if err != nil {
		return DashboardSnapshot{}, err
	}
	byProject, err := s.queryBreakdown(ctx, "project", dayBucket)
	if err != nil {
		return DashboardSnapshot{}, err
	}
	hourly, err := s.queryHourly24h(ctx, now)
	if err != nil {
		return DashboardSnapshot{}, err
	}

	return DashboardSnapshot{
		Totals:     totals,
		ByModel:    byModel,
		ByProject:  byProject,
		Hourly24h:  hourly,
		QueueDrops: s.queueDrops.Load(),
	}, nil
}

func (s *SQLiteStore) queryBreakdown(ctx context.Context, column, dayBucket string) ([]BreakdownRow, error) {
	if column != "model" && column != "project" {
		return nil, fmt.Errorf("invalid breakdown column %q", column)
	}
	q := fmt.Sprintf(`
		SELECT
			CASE WHEN %s = '' THEN 'unspecified' ELSE %s END AS grp,
			COUNT(*),
			COALESCE(SUM(CASE WHEN blocked = 1 THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(input_tokens), 0),
			COALESCE(SUM(output_tokens), 0),
			COALESCE(SUM(cost_usd), 0),
			COALESCE(SUM(CASE WHEN blocked = 0 AND pricing_known = 0 THEN 1 ELSE 0 END), 0)
		FROM requests
		WHERE day_bucket = ?
		GROUP BY grp
		ORDER BY COALESCE(SUM(cost_usd), 0) DESC, COUNT(*) DESC
		LIMIT 25
	`, column, column)

	rows, err := s.reader.QueryContext(ctx, q, dayBucket)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]BreakdownRow, 0)
	for rows.Next() {
		var r BreakdownRow
		if err := rows.Scan(&r.Key, &r.Requests, &r.Blocked, &r.InputTokens, &r.OutputTokens, &r.CostUSD, &r.UnpricedCount); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func (s *SQLiteStore) queryHourly24h(ctx context.Context, now time.Time) ([]HourlyBucket, error) {
	currentHour := now.Local().Truncate(time.Hour)
	startHour := currentHour.Add(-23 * time.Hour)

	buckets := make([]HourlyBucket, 24)
	indexByEpochHour := make(map[int64]int, 24)
	for i := 0; i < 24; i++ {
		t := startHour.Add(time.Duration(i) * time.Hour)
		epHour := t.UnixMilli() / 3_600_000
		buckets[i] = HourlyBucket{
			Hour:        t.Format("15:00"),
			TimestampMs: t.UnixMilli(),
		}
		indexByEpochHour[epHour] = i
	}

	rows, err := s.reader.QueryContext(ctx, `
		SELECT
			(created_at / 3600000) AS ep_hour,
			COUNT(*),
			COALESCE(SUM(CASE WHEN blocked = 1 THEN 1 ELSE 0 END), 0),
			COALESCE(SUM(cost_usd), 0),
			COALESCE(SUM(input_tokens), 0),
			COALESCE(SUM(output_tokens), 0)
		FROM requests
		WHERE created_at >= ?
		GROUP BY ep_hour
	`, startHour.UnixMilli())
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	for rows.Next() {
		var epHour, reqs, blocked, inTok, outTok int64
		var cost float64
		if err := rows.Scan(&epHour, &reqs, &blocked, &cost, &inTok, &outTok); err != nil {
			return nil, err
		}
		if idx, ok := indexByEpochHour[epHour]; ok {
			buckets[idx].Requests = reqs
			buckets[idx].Blocked = blocked
			buckets[idx].CostUSD = cost
			buckets[idx].InputTokens = inTok
			buckets[idx].OutputTokens = outTok
		}
	}
	return buckets, rows.Err()
}

func (s *SQLiteStore) ListRequests(ctx context.Context, f RequestFilter) ([]RequestRecord, error) {
	limit := f.Limit
	if limit <= 0 || limit > 200 {
		limit = 50
	}

	var conds []string
	var args []any

	switch strings.ToLower(strings.TrimSpace(f.Filter)) {
	case "blocked":
		conds = append(conds, "blocked = 1")
	case "allowed":
		conds = append(conds, "blocked = 0")
	case "errors":
		conds = append(conds, "blocked = 0 AND status_code >= 400")
	}

	if p := strings.ToLower(strings.TrimSpace(f.Provider)); p != "" && p != "all" {
		conds = append(conds, "provider = ?")
		args = append(args, p)
	}
	if prj := strings.TrimSpace(f.Project); prj != "" {
		conds = append(conds, "project = ?")
		args = append(args, prj)
	}

	where := ""
	if len(conds) > 0 {
		where = "WHERE " + strings.Join(conds, " AND ")
	}
	args = append(args, limit)

	q := fmt.Sprintf(`
		SELECT
			id, created_at, day_bucket, provider, model, project, user_id, endpoint,
			prompt_hash, prompt_preview, stream, blocked, block_reason, status_code,
			input_tokens, output_tokens, cached_tokens, usage_source, pricing_known,
			cost_usd, latency_ms
		FROM requests
		%s
		ORDER BY id DESC
		LIMIT ?
	`, where)

	rows, err := s.reader.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]RequestRecord, 0)
	for rows.Next() {
		var r RequestRecord
		var streamInt, blockedInt, knownInt int
		if err := rows.Scan(
			&r.ID, &r.CreatedAt, &r.DayBucket, &r.Provider, &r.Model, &r.Project, &r.UserID, &r.Endpoint,
			&r.PromptHash, &r.PromptPreview, &streamInt, &blockedInt, &r.BlockReason, &r.StatusCode,
			&r.InputTokens, &r.OutputTokens, &r.CachedTokens, &r.UsageSource, &knownInt,
			&r.CostUSD, &r.LatencyMs,
		); err != nil {
			return nil, err
		}
		r.Stream = streamInt == 1
		r.Blocked = blockedInt == 1
		r.PricingKnown = knownInt == 1
		out = append(out, r)
	}
	return out, rows.Err()
}

func (s *SQLiteStore) ListAlerts(ctx context.Context, limit int) ([]AlertRecord, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	rows, err := s.reader.QueryContext(ctx, `
		SELECT id, created_at, level, event_type, message, delivered
		FROM alerts
		ORDER BY id DESC
		LIMIT ?
	`, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]AlertRecord, 0)
	for rows.Next() {
		var a AlertRecord
		var deliv int
		if err := rows.Scan(&a.ID, &a.CreatedAt, &a.Level, &a.EventType, &a.Message, &deliv); err != nil {
			return nil, err
		}
		a.Delivered = deliv == 1
		out = append(out, a)
	}
	return out, rows.Err()
}

func (s *SQLiteStore) ResetDay(ctx context.Context, dayBucket string) error {
	if err := s.Flush(ctx); err != nil {
		return err
	}
	_, err := s.writer.ExecContext(ctx, `DELETE FROM requests WHERE day_bucket = ?`, dayBucket)
	return err
}

func (s *SQLiteStore) PruneOlderThan(ctx context.Context, cutoffMs int64) (int64, error) {
	if err := s.Flush(ctx); err != nil {
		return 0, err
	}
	resReq, err := s.writer.ExecContext(ctx, `DELETE FROM requests WHERE created_at < ?`, cutoffMs)
	if err != nil {
		return 0, err
	}
	reqDeleted, _ := resReq.RowsAffected()

	resAlert, err := s.writer.ExecContext(ctx, `DELETE FROM alerts WHERE created_at < ?`, cutoffMs)
	if err != nil {
		return reqDeleted, err
	}
	alertDeleted, _ := resAlert.RowsAffected()
	return reqDeleted + alertDeleted, nil
}

func (s *SQLiteStore) QueueDrops() int64 {
	return s.queueDrops.Load()
}

func (s *SQLiteStore) Close() error {
	if !s.closed.CompareAndSwap(false, true) {
		return nil
	}
	close(s.stopCh)
	s.wg.Wait()

	var errR error
	if s.reader != nil && s.reader != s.writer {
		errR = s.reader.Close()
	}
	errW := s.writer.Close()
	return errors.Join(errR, errW)
}

func boolToInt(v bool) int {
	if v {
		return 1
	}
	return 0
}
