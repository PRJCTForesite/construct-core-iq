/**
 * Verified sign-in against the Foresite FastAPI service (POST /auth/login, GET /auth/me).
 * /auth/me is the source of truth for user, organisation and role. The JWT is kept only in
 * this browser's storage for the session; passwords are never stored.
 */
import { createApiClient, type ApiClient } from '@/lib/api/apiClient';
import { API_URL, liveDataEnabled, readLivePreference } from '@/lib/api/config';
import type { AccountRole } from './access-contracts';
import type { Account } from './contracts';

export const LIVE_SESSION_KEY = 'foresite.live-session.v1';
const ROLES: AccountRole[] = ['Owner', 'Administrator', 'Project Manager', 'Supervisor', 'Trade', 'Client'];

export type ApiMe = {
  user_id: number | string; email: string; first_name?: string | null; last_name?: string | null;
  organisation_id?: number | string | null; organisation_name?: string | null; role?: string | null;
  memberships?: ApiMembership[] | null; active_organisation_id?: number | string | null; needs_organisation_selection?: boolean | null;
};
export type ApiMembership = { organisation_id: number | string; organisation_name?: string | null; role?: string | null };
/** organisationId is the raw API organisation id chosen for this session (sent as X-Organisation-Id). */
export type LiveSession = { token: string; me: ApiMe; at: number; organisationId?: string };
export const ORGANISATION_CHANGE_EVENT = 'foresite:organisation-change';
const OUTSIDE_ROLES = new Set<AccountRole>(['Trade', 'Client']);
const roleOf = (value: unknown) => ROLES.find(r => r.toLowerCase() === String(value ?? '').trim().toLowerCase());

/** Every organisation the person belongs to, falling back to the single top-level organisation. */
export function membershipsFromMe(me: ApiMe): ApiMembership[] {
  if (Array.isArray(me.memberships) && me.memberships.length) return me.memberships.filter(m => m && m.organisation_id != null);
  return me.organisation_id == null ? [] : [{ organisation_id: me.organisation_id, organisation_name: me.organisation_name ?? null, role: me.role ?? null }];
}
/** The organisation in use: the stored choice, else the API's active one, else the only one. */
export function activeOrganisationId(session: LiveSession): string | null {
  const list = membershipsFromMe(session.me);
  const ids = list.map(m => String(m.organisation_id));
  if (session.organisationId && ids.includes(session.organisationId)) return session.organisationId;
  if (session.me.active_organisation_id != null && ids.includes(String(session.me.active_organisation_id))) return String(session.me.active_organisation_id);
  if (list.length === 1 && ids[0]) return ids[0];
  return null;
}
export function needsOrganisationChoice(session: LiveSession) { return activeOrganisationId(session) === null && membershipsFromMe(session.me).length > 1; }
export function activeMembership(session: LiveSession): ApiMembership | null {
  const id = activeOrganisationId(session);
  return membershipsFromMe(session.me).find(m => String(m.organisation_id) === id) ?? null;
}
/** Trade and client companies working on another builder's projects get a restricted, read-only view. */
export function isOutsideRole(role: unknown) { const r = roleOf(role); return r ? OUTSIDE_ROLES.has(r) : false; }

/** Who is signed in and where, for the app shell: full name (email when no name is stored) and the active organisation. */
export function liveIdentity(session: LiveSession) {
  const parts = [session.me.first_name, session.me.last_name].map(part => (part ?? '').trim()).filter(Boolean);
  const name = parts.join(' ') || session.me.email;
  const initials = (parts.length ? parts.map(part => part[0] ?? '').join('') : session.me.email.slice(0, 2)).slice(0, 2).toUpperCase();
  return { name, initials, company: activeMembership(session)?.organisation_name?.trim() || '', email: session.me.email };
}
/** True when the signed-in person does not belong to any organisation yet. */
export function hasNoOrganisation(session: LiveSession) { return membershipsFromMe(session.me).length === 0; }

export function liveAuthAvailable() {
  if (typeof window === 'undefined') return false;
  return liveDataEnabled({ url: API_URL, preference: readLivePreference(), isDev: import.meta.env.DEV });
}

export function accountFromMe(me: ApiMe): Account {
  const name = [me.first_name, me.last_name].filter(Boolean).join(' ').trim();
  return {
    id: `api-user-${me.user_id}`,
    email: me.email,
    ...(name ? { name } : {}),
    memberships: membershipsFromMe(me).map(m => {
      const role = roleOf(m.role);
      return { organisationId: `api-org-${m.organisation_id}`, organisationName: m.organisation_name ?? 'Organisation', roles: role ? [role] : [], projectIds: [] };
    }),
  } as Account;
}

export function readLiveSession(): LiveSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LIVE_SESSION_KEY) || window.sessionStorage.getItem(LIVE_SESSION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as LiveSession;
    return typeof value?.token === 'string' && value.me && typeof value.me.email === 'string' ? value : null;
  } catch { return null; }
}
export function clearLiveSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(LIVE_SESSION_KEY);
  window.sessionStorage.removeItem(LIVE_SESSION_KEY);
}
export const liveAccessToken = () => readLiveSession()?.token ?? null;
export function liveOrganisationId() { const session = readLiveSession(); return session ? activeOrganisationId(session) : null; }

function writeLiveSession(session: LiveSession, remember?: boolean) {
  const useLocal = remember ?? Boolean(window.localStorage.getItem(LIVE_SESSION_KEY));
  clearLiveSession();
  (useLocal ? window.localStorage : window.sessionStorage).setItem(LIVE_SESSION_KEY, JSON.stringify(session));
}
/** Remembers the chosen organisation (or forgets it with null) and tells the app to reload its data. */
export function selectLiveOrganisation(organisationId: string | null) {
  const session = readLiveSession();
  if (!session) return;
  const { organisationId: _old, ...rest } = session;
  writeLiveSession(organisationId ? { ...rest, organisationId } : { ...rest, me: { ...rest.me, active_organisation_id: null } });
  window.dispatchEvent(new CustomEvent(ORGANISATION_CHANGE_EVENT));
}
/** 404 "Organisation not found" or a 400 about X-Organisation-Id means the person must choose again. */
export function isOrganisationError(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const { status, message } = error as { status?: unknown; message?: unknown };
  const text = typeof message === 'string' ? message : '';
  return (status === 404 && /organisation not found/i.test(text)) || (status === 400 && /x-organisation-id/i.test(text));
}

export type LiveRegistration = { email: string; password: string; first_name?: string; last_name?: string; phone?: string };
/** One reply in the sign-in steps. pending_token is only ever sent back in a request body, never as a Bearer token. */
export type StepReply = {
  success?: boolean; message?: string | null; next_step?: string | null; pending_token?: string | null; access_token?: string | null;
  sent_to?: string | null; code_sent?: boolean | null; mfa_method?: string | null; methods?: string[] | null; phone_on_file?: string | null;
  secret?: string | null; otpauth_uri?: string | null; recovery_codes?: string[] | null; email?: string | null;
};
const refusal = (reply: StepReply | undefined, fallback: string) => new Error(typeof reply?.message === 'string' && reply.message.trim() ? reply.message : fallback);
/** POST /auth/register. Answers the first sign-in step, or success:false (for example "Email already exists"). */
export async function liveRegister(input: LiveRegistration, client?: ApiClient): Promise<StepReply> {
  const api = client ?? createApiClient({ baseUrl: API_URL ?? '' });
  const reply = await api.post<StepReply>('/auth/register', input);
  if (reply?.success === false) throw refusal(reply, 'The account could not be created.');
  return reply ?? {};
}
/** POST /organisations/ makes the signed-in person its Owner; /auth/me is then re-read so the session lists it. */
export async function liveCreateOrganisation(organisationName: string, client?: ApiClient): Promise<LiveSession> {
  const current = readLiveSession();
  if (!current) throw new Error('Sign in before setting up an organisation.');
  const api = client ?? createApiClient({ baseUrl: API_URL ?? '', getAccessToken: () => current.token });
  await api.post<unknown>('/organisations/', { organisation_name: organisationName });
  const me = await api.get<ApiMe>('/auth/me');
  if (!me || typeof me.email !== 'string') throw new Error('The Foresite server did not return your account details.');
  const base: LiveSession = { token: current.token, me, at: current.at };
  const chosen = activeOrganisationId(base);
  const session: LiveSession = chosen ? { ...base, organisationId: chosen } : base;
  writeLiveSession(session);
  return session;
}
/** True for a 401 on a real signed-in session: the token is no longer accepted. */
export function isSessionExpired(error: unknown) {
  return Boolean(error && typeof error === 'object' && (error as { status?: unknown }).status === 401 && readLiveSession());
}

/** POST /auth/login: checks the password and answers the next sign-in step (or "done" with the access token). */
export async function liveBeginSignIn(email: string, password: string, client?: ApiClient): Promise<StepReply> {
  const api = client ?? createApiClient({ baseUrl: API_URL ?? '' });
  const reply = await api.post<StepReply>('/auth/login', { email, password });
  if (reply?.success === false) throw refusal(reply, 'Sign-in failed. Check your email and password.');
  return reply ?? {};
}
/** The last step: only the access token becomes the session, with /auth/me as the source of truth. */
export async function liveFinishSignIn(token: string, remember: boolean, client?: ApiClient): Promise<LiveSession> {
  const authed = client ?? createApiClient({ baseUrl: API_URL ?? '', getAccessToken: () => token });
  const me = await authed.get<ApiMe>('/auth/me');
  if (!me || typeof me.email !== 'string') throw new Error('The Foresite server did not return your account details.');
  const base: LiveSession = { token, me, at: Date.now() };
  const chosen = activeOrganisationId(base);
  const session: LiveSession = chosen ? { ...base, organisationId: chosen } : base;
  if (typeof window !== 'undefined') writeLiveSession(session, remember);
  return session;
}
/** Where a freshly signed-in person goes: set up a company, pick one of several, or straight to the dashboard. */
export function afterSignIn(session: LiveSession): 'create-company' | 'choose-organisation' | 'dashboard' {
  return hasNoOrganisation(session) ? 'create-company' : needsOrganisationChoice(session) ? 'choose-organisation' : 'dashboard';
}
/** Owners and Administrators manage billing and plans. */
export function isCompanyAdmin(session: LiveSession | null) { const role = session ? roleOf(activeMembership(session)?.role) : undefined; return role === 'Owner' || role === 'Administrator'; }

/** Password-only sign-in. Accounts that still need verification steps are sent through the sign-in screens instead. */
export async function liveSignIn(email: string, password: string, remember: boolean, client?: ApiClient): Promise<LiveSession> {
  const reply = await liveBeginSignIn(email, password, client);
  if (!reply.access_token) throw refusal(reply.next_step ? {} : reply, reply.next_step ? 'Finish the sign-in steps on the sign-in page.' : 'The Foresite server did not return a sign-in token.');
  return liveFinishSignIn(reply.access_token, remember, client);
}
