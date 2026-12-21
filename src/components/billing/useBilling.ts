import { useEffect, useSyncExternalStore } from "react";
import { createBillingApi, type Billing } from "@/lib/services/billing";
import { liveClient } from "@/lib/services/liveClient";
import { ORGANISATION_CHANGE_EVENT, readLiveSession } from "@/lib/services/liveAuth";

/** One shared copy of GET /billing for banners, the billing page and the dashboard card. */
type State = { billing: Billing | null; error: string | null; loadedAt: number };
let state: State = { billing: null, error: null, loadedAt: 0 };
const EMPTY: State = { billing: null, error: null, loadedAt: 0 };
const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;
const set = (next: State) => { state = next; for (const listener of listeners) listener(); };
export const REFRESH_MS = 5 * 60_000;

export function refreshBilling(): Promise<void> {
  if (!readLiveSession()) { set(EMPTY); return Promise.resolve(); }
  inFlight ??= createBillingApi(liveClient()).get()
    .then(billing => set({ billing: billing ?? {}, error: null, loadedAt: Date.now() }), cause => set({ ...state, error: cause instanceof Error ? cause.message : "Billing could not be loaded.", loadedAt: Date.now() }))
    .finally(() => { inFlight = null; });
  return inFlight;
}
/** Loads billing on first use, every five minutes, and again when the organisation changes. */
export function useBilling(enabled = true) {
  const value = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => state, () => EMPTY);
  useEffect(() => {
    if (!enabled) return;
    if (Date.now() - state.loadedAt > REFRESH_MS) void refreshBilling();
    const timer = window.setInterval(() => void refreshBilling(), REFRESH_MS);
    const changed = () => { set(EMPTY); void refreshBilling(); };
    window.addEventListener(ORGANISATION_CHANGE_EVENT, changed);
    return () => { window.clearInterval(timer); window.removeEventListener(ORGANISATION_CHANGE_EVENT, changed); };
  }, [enabled]);
  return { ...value, loading: enabled && value.loadedAt === 0 };
}
