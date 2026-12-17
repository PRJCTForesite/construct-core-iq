import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePlatform } from '@/components/platform/PlatformProvider';
import { ApiError, createApiClient } from '@/lib/api/apiClient';
import { API_URL } from '@/lib/api/config';
import { createDashboardApi, type ApiDashboardOverview } from '@/lib/api/foresiteApi';
import { authService } from '@/lib/services/authService';
import { activeMembership, activeOrganisationId, isOrganisationError, liveAccessToken, liveOrganisationId, ORGANISATION_CHANGE_EVENT, readLiveSession, type LiveSession } from '@/lib/services/liveAuth';

export type OverviewState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: ApiDashboardOverview };

/** 401 ends the session and returns to sign-in; an unknown organisation returns to the chooser. True when handled. */
export function handleDashboardAuthError(error: unknown) {
  if (error instanceof ApiError && error.status === 401) { authService.logout(); window.location.assign('/login'); return true; }
  if (isOrganisationError(error)) { window.location.assign('/login/workspaces'); return true; }
  return false;
}

/** Live dashboard only applies to a real signed-in session with live data on; otherwise the page stays on samples. */
export function useDashboardLive() {
  const { liveData } = usePlatform();
  const [session, setSession] = useState<LiveSession | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [overview, setOverview] = useState<OverviewState>({ status: 'loading' });
  useEffect(() => {
    const read = () => setSession(readLiveSession());
    read();
    window.addEventListener(ORGANISATION_CHANGE_EVENT, read);
    return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, read);
  }, []);
  const api = useMemo(() => (API_URL ? createDashboardApi(createApiClient({ baseUrl: API_URL, getAccessToken: liveAccessToken, getOrganisationId: liveOrganisationId })) : null), []);
  const live = Boolean(api && session) && liveData.status !== 'off' && liveData.status !== 'unconfigured';
  const organisationId = session ? activeOrganisationId(session) : null;
  const membership = session ? activeMembership(session) : null;

  useEffect(() => {
    if (!live || !api) return;
    let cancelled = false;
    setOverview({ status: 'loading' });
    api.overview()
      .then(data => { if (!cancelled) setOverview({ status: 'ready', data: data ?? {} }); })
      .catch(error => { if (!cancelled && !handleDashboardAuthError(error)) setOverview({ status: 'error' }); });
    return () => { cancelled = true; };
  }, [live, api, organisationId, attempt]);

  const retry = useCallback(() => setAttempt(value => value + 1), []);
  return {
    live, api: live ? api : null, organisationId, overview, retry,
    organisationName: membership?.organisation_name ?? session?.me.organisation_name ?? null,
    role: membership?.role ?? session?.me.role ?? null,
    firstName: session?.me.first_name ?? null,
  };
}
