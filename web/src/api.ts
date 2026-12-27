import type {
  AlertRecord,
  OverviewResponse,
  ProviderFilter,
  RequestRecord,
  RequestVerdictFilter,
} from './types';

const STORAGE_TOKEN_KEY = 'fusebox_admin_token';
const DEFAULT_TIMEOUT_MS = 8000;

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function resolveAuthToken(): string {
  const meta = document.querySelector('meta[name="fusebox-token"]');
  const metaVal = meta?.getAttribute('content')?.trim() ?? '';
  if (metaVal !== '' && metaVal !== '__FUSEBOX_UI_TOKEN__') {
    return metaVal;
  }
  return window.sessionStorage.getItem(STORAGE_TOKEN_KEY) ?? '';
}

export function saveManualAuthToken(token: string): void {
  const trimmed = token.trim();
  if (trimmed === '') {
    window.sessionStorage.removeItem(STORAGE_TOKEN_KEY);
  } else {
    window.sessionStorage.setItem(STORAGE_TOKEN_KEY, trimmed);
  }
}

async function requestJSON<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST';
    signal?: AbortSignal;
    timeoutMs?: number;
  } = {},
): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(new DOMException('Request timed out', 'TimeoutError')),
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  );

  const onExternalAbort = () => controller.abort(options.signal?.reason);
  if (options.signal) {
    if (options.signal.aborted) {
      window.clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    options.signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    const token = resolveAuthToken();
    if (token !== '') {
      headers['X-Fusebox-Token'] = token;
    }

    const res = await window.fetch(path, {
      method: options.method ?? 'GET',
      headers,
      signal: controller.signal,
    });

    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errBody = (await res.json()) as { error?: string };
        if (errBody.error) {
          detail = errBody.error;
        }
      } catch {
        // ignore JSON parse failure on error body
      }
      throw new ApiError(detail, res.status);
    }

    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timeoutId);
    options.signal?.removeEventListener('abort', onExternalAbort);
  }
}

export async function fetchOverview(signal?: AbortSignal): Promise<OverviewResponse> {
  return requestJSON<OverviewResponse>('/api/admin/overview', { signal });
}

export async function fetchRequests(
  params: {
    limit?: number;
    filter: RequestVerdictFilter;
    provider: ProviderFilter;
  },
  signal?: AbortSignal,
): Promise<RequestRecord[]> {
  const qs = new URLSearchParams({
    limit: String(params.limit ?? 60),
    filter: params.filter,
    provider: params.provider,
  });
  const data = await requestJSON<{ requests: RequestRecord[] }>(
    `/api/admin/requests?${qs.toString()}`,
    { signal },
  );
  return data.requests;
}

export async function fetchAlerts(signal?: AbortSignal): Promise<AlertRecord[]> {
  const data = await requestJSON<{ alerts: AlertRecord[] }>('/api/admin/alerts?limit=10', {
    signal,
  });
  return data.alerts;
}

export async function triggerKillSwitch(): Promise<void> {
  await requestJSON<{ kill_switch_active: boolean }>('/api/admin/kill', { method: 'POST' });
}

export async function triggerResumeCircuit(): Promise<void> {
  await requestJSON<{ kill_switch_active: boolean }>('/api/admin/resume', { method: 'POST' });
}

export async function triggerClearCooldowns(): Promise<void> {
  await requestJSON<{ cleared: number }>('/api/admin/cooldowns/clear', { method: 'POST' });
}

export async function triggerResetToday(): Promise<void> {
  await requestJSON<{ reset: boolean }>('/api/admin/reset-today', { method: 'POST' });
}
