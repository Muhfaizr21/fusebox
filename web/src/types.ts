export type CircuitState =
  | 'ARMED'
  | 'TRIPPED_KILL_SWITCH'
  | 'TRIPPED_BUDGET'
  | 'TRIPPED_COOLDOWN';

export interface BudgetStatus {
  day_bucket: string;
  daily_limit_usd: number;
  spent_usd: number;
  in_flight_reserve_usd: number;
  remaining_usd: number;
  usage_percent: number;
  soft_warning_percent: number;
  mode: 'hard_block' | 'alert_only';
  budget_tripped: boolean;
}

export interface CooldownInfo {
  scope: string;
  provider: string;
  model: string;
  project: string;
  user_id: string;
  prompt_hash: string;
  remaining_seconds: number;
  expires_at_ms: number;
  hit_count: number;
}

export interface LoopDetectionConfig {
  enabled: boolean;
  max_identical_requests: number;
  window_seconds: number;
  cooldown_seconds: number;
}

export interface FirewallStatus {
  kill_switch_active: boolean;
  circuit_state: CircuitState;
  budget: BudgetStatus;
  active_cooldowns: CooldownInfo[];
  max_input_tokens: number;
  loop_config: LoopDetectionConfig;
  fail_mode: 'fail_open' | 'fail_closed';
}

export interface DayTotals {
  day_bucket: string;
  total_cost_usd: number;
  total_requests: number;
  blocked_count: number;
  error_count: number;
  unpriced_count: number;
  input_tokens: number;
  output_tokens: number;
}

export interface BreakdownRow {
  key: string;
  requests: number;
  blocked: number;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  unpriced_count: number;
}

export interface HourlyBucket {
  hour: string;
  timestamp_ms: number;
  requests: number;
  blocked: number;
  cost_usd: number;
  input_tokens: number;
  output_tokens: number;
}

export interface DashboardSnapshot {
  totals: DayTotals;
  by_model: BreakdownRow[];
  by_project: BreakdownRow[];
  hourly_24h: HourlyBucket[];
  queue_drops: number;
}

export interface ServerInfo {
  listen_addr: string;
  uptime_seconds: number;
  redact_prompts: boolean;
  webhook_configured: boolean;
  inject_stream: boolean;
}

export interface OverviewResponse {
  server: ServerInfo;
  firewall: FirewallStatus;
  metrics: DashboardSnapshot;
}

export interface RequestRecord {
  id: number;
  created_at: number;
  day_bucket: string;
  provider: string;
  model: string;
  project: string;
  user_id: string;
  endpoint: string;
  prompt_hash: string;
  prompt_preview?: string;
  stream: boolean;
  blocked: boolean;
  block_reason: string;
  status_code: number;
  input_tokens: number;
  output_tokens: number;
  cached_tokens: number;
  usage_source: 'exact' | 'estimated' | 'none';
  pricing_known: boolean;
  cost_usd: number;
  latency_ms: number;
}

export interface AlertRecord {
  id: number;
  created_at: number;
  level: 'warning' | 'critical';
  event_type: string;
  message: string;
  delivered: boolean;
}

export type RequestVerdictFilter = 'all' | 'blocked' | 'allowed' | 'errors';
export type ProviderFilter = 'all' | 'openai' | 'anthropic' | 'gemini' | 'openrouter';
