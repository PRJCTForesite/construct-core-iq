import { describe, expect, it } from 'vitest';
import { createApiClient } from '@/lib/api/apiClient';
import { projectFromApi, projectToApi } from '@/lib/api/serializers';
import { accountFromMe, activeOrganisationId, hasNoOrganisation, liveIdentity, isOrganisationError, isOutsideRole, isSessionExpired, liveRegister, liveSignIn, needsOrganisationChoice, type ApiMe, type LiveSession } from './liveAuth';
import { ApiError } from '@/lib/api/apiClient';

const multi: ApiMe = { user_id: 4, email: 'sam@example.com', organisation_id: null, organisation_name: null, role: null, needs_organisation_selection: true, active_organisation_id: null,
  memberships: [{ organisation_id: 1, organisation_name: 'Hartley Construction', role: 'Owner' }, { organisation_id: 2, organisation_name: 'ABC Electrical', role: 'Trade' }] };
const single: ApiMe = { user_id: 5, email: 'jo@example.com', organisation_id: 3, organisation_name: 'XYZ Builders', role: 'Administrator' };
const session = (me: ApiMe, organisationId?: string): LiveSession => ({ token: 't', me, at: 0, ...(organisationId ? { organisationId } : {}) });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('organisation memberships', () => {
  it('builds one membership per organisation from /auth/me', () => {
    expect(accountFromMe(multi).memberships).toEqual([
      { organisationId: 'api-org-1', organisationName: 'Hartley Construction', roles: ['Owner'], projectIds: [] },
      { organisationId: 'api-org-2', organisationName: 'ABC Electrical', roles: ['Trade'], projectIds: [] },
    ]);
  });
  it('keeps single-organisation people exactly as before', () => {
    expect(accountFromMe(single).memberships).toEqual([{ organisationId: 'api-org-3', organisationName: 'XYZ Builders', roles: ['Administrator'], projectIds: [] }]);
    expect(activeOrganisationId(session(single))).toBe('3');
    expect(needsOrganisationChoice(session(single))).toBe(false);
  });
  it('asks people with several organisations to choose until they do', () => {
    expect(needsOrganisationChoice(session(multi))).toBe(true);
    expect(activeOrganisationId(session(multi, '2'))).toBe('2');
    expect(activeOrganisationId(session(multi, '99'))).toBeNull();
  });
  it('treats trade and client roles as outside companies', () => {
    expect(isOutsideRole('Trade')).toBe(true); expect(isOutsideRole('client')).toBe(true); expect(isOutsideRole('Owner')).toBe(false);
  });
  it('sends people back to the chooser on organisation errors only', () => {
    expect(isOrganisationError(new ApiError('Organisation not found', 404))).toBe(true);
    expect(isOrganisationError(new ApiError('X-Organisation-Id header required', 400))).toBe(true);
    expect(isOrganisationError(new ApiError('Project not found', 404))).toBe(false);
  });
});

describe('API client', () => {
  it('sends the selected organisation as X-Organisation-Id', async () => {
    let seen: string | null = null;
    const client = createApiClient({ baseUrl: 'https://api.test', getOrganisationId: () => '2', fetch: (async (_u: RequestInfo | URL, init?: RequestInit) => { seen = new Headers(init?.headers).get('X-Organisation-Id'); return json([]); }) as typeof fetch });
    await client.get('/projects');
    expect(seen).toBe('2');
  });
});

describe('sign-in failures', () => {
  it('shows the server message when login answers success: false', async () => {
    const client = createApiClient({ baseUrl: 'https://api.test', fetch: (async () => json({ success: false, message: 'Incorrect email or password' })) as typeof fetch });
    await expect(liveSignIn('a@b.com', 'x', false, client)).rejects.toThrow('Incorrect email or password');
  });
});

describe('restricted projects', () => {
  it('marks a withheld project value and never sends $0 back', () => {
    const record = projectFromApi({ project_id: 1, project_name: 'Bayview', project_value: null, client_id: null });
    expect(record.remote?.valueHidden).toBe(true);
    expect(projectToApi(record)).not.toHaveProperty('project_value');
    expect(projectToApi(record)).not.toHaveProperty('client_id');
  });
});

describe('hosted API account replies', () => {
  it('registers with POST /auth/register and passes on the server reason when it refuses', async () => {
    const bodies: unknown[] = [];
    const replies = [json({ success: true, message: 'User created', user_id: 1 }), json({ success: false, message: 'Email already exists' })];
    const client = createApiClient({ baseUrl: 'https://api.example.com', fetch: (async (url: RequestInfo | URL, init?: RequestInit) => { bodies.push([String(url), JSON.parse(String(init?.body))]); return replies.shift() ?? json({}); }) as typeof fetch });
    await liveRegister({ email: 'new@example.com', password: 'pw-123456', first_name: 'New', last_name: 'Person' }, client);
    expect(bodies[0]).toEqual(['https://api.example.com/auth/register', { email: 'new@example.com', password: 'pw-123456', first_name: 'New', last_name: 'Person' }]);
    await expect(liveRegister({ email: 'new@example.com', password: 'pw-123456' }, client)).rejects.toThrow('Email already exists');
  });
  it('does not treat a 401 as an expired session when nobody is signed in', () => {
    expect(isSessionExpired(new ApiError('Unauthorized', 401, 'Unauthorized'))).toBe(false);
    expect(isSessionExpired(new ApiError('Forbidden', 403))).toBe(false);
  });
});

describe('live identity (no sample names in live mode)', () => {
  const session = (me: ApiMe, organisationId?: string): LiveSession => ({ token: 't', me, at: 0, ...(organisationId ? { organisationId } : {}) });
  it('shows the signed-in name and the active organisation', () => {
    expect(liveIdentity(session({ ...multi, first_name: 'Sam', last_name: 'Patel' }, '2'))).toEqual({ name: 'Sam Patel', initials: 'SP', company: 'ABC Electrical', email: 'sam@example.com' });
  });
  it('falls back to the email when no name is stored', () => {
    const who = liveIdentity(session({ ...single, first_name: '', last_name: null }));
    expect(who.name).toBe('jo@example.com');
    expect(who.initials).toBe('JO');
    expect(who.company).toBe('XYZ Builders');
  });
  it('recognises a person with no organisation, who is asked to create their company', () => {
    const none: ApiMe = { user_id: 9, email: 'new@example.com', organisation_id: null, memberships: [] };
    expect(hasNoOrganisation(session(none))).toBe(true);
    expect(hasNoOrganisation(session(single))).toBe(false);
    expect(liveIdentity(session(none)).company).toBe('');
  });
});
