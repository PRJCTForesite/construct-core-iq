import { useEffect, useState } from 'react';
import { createApiClient } from '@/lib/api/apiClient';
import { API_URL, liveDataEnabled, readLivePreference } from '@/lib/api/config';
import { health } from '@/lib/api/foresiteApi';

type Status = 'checking' | 'connected' | 'offline';
const LABEL: Record<Status, string> = { checking: 'Checking…', connected: 'Connected', offline: 'Offline' };
const DOT: Record<Status, string> = { checking: 'bg-muted-foreground', connected: 'bg-health-good', offline: 'bg-health-critical' };

/** GET /health answers {"database":"connected"}; any other database value counts as offline. */
export function healthStatus(reply: unknown): 'connected' | 'offline' {
  if (reply && typeof reply === 'object' && 'database' in reply) return (reply as { database: unknown }).database === 'connected' ? 'connected' : 'offline';
  return 'connected';
}

/** Small footer indicator for testing. Hidden when no server is in use on this device. */
export function ApiStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    if (!API_URL || !liveDataEnabled({ url: API_URL, preference: readLivePreference(), isDev: import.meta.env.DEV })) return;
    const client = createApiClient({ baseUrl: API_URL, timeoutMs: 8000 });
    let cancelled = false;
    const check = () => health(client)
      .then(reply => { if (!cancelled) setStatus(healthStatus(reply)); })
      .catch(() => { if (!cancelled) setStatus('offline'); });
    setStatus('checking');
    void check();
    const timer = window.setInterval(() => { void check(); }, 60000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, []);
  if (!status) return null;
  return (
    <span data-testid="api-status" data-status={status} role="status" className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
      <span aria-hidden className={`size-1.5 rounded-full ${DOT[status]}`} />
      Foresite server: {LABEL[status]}
    </span>
  );
}
