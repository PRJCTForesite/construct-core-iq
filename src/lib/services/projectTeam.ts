/** Project team, guest places and invitations on the Foresite server. */
import type { ApiClient } from '@/lib/api/apiClient';

export type TeamMember = { userId: string; name: string; email: string; role: string; guest: 'client' | 'trade' | null };
export type GuestUsage = { plan?: string | null; clients: { used: number; limit: number }; trades: { used: number; limit: number } };
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '');
export function guestKind(role: string): 'client' | 'trade' | null { const r = role.toLowerCase(); return r.includes('client') ? 'client' : r.includes('trade') ? 'trade' : null; }

/** Reads the team list whether it arrives as a bare list or wrapped, with a name built from whatever is present. */
export function teamFromApi(value: unknown): TeamMember[] {
  const body = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  const rows = Array.isArray(value) ? value : body ? (['team', 'members', 'users', 'organisation_users', 'items', 'data'].map(key => body[key]).find(Array.isArray) as unknown[] | undefined) ?? [] : [];
  return rows.flatMap(row => {
    if (!row || typeof row !== 'object') return [];
    const r = row as Record<string, unknown>;
    const userId = text(r['user_id'] ?? r['id']);
    if (!userId) return [];
    const email = text(r['email']);
    const name = [text(r['first_name']), text(r['last_name'])].filter(Boolean).join(' ') || text(r['name']) || text(r['full_name']) || email || `User ${userId}`;
    const role = text(r['project_role'] ?? r['role']) || 'Member';
    return [{ userId, name, email, role, guest: guestKind(role) }];
  });
}
export const TEAM_ROLES = ['Project Manager', 'Contract Administrator', 'Site Manager', 'Supervisor', 'Engineer', 'Document Controller', 'Project Controls', 'Trade Contractor', 'Client'] as const;
/** One plain line per role, shown on the role cards. */
export const TEAM_ROLE_HINTS: Record<(typeof TEAM_ROLES)[number], string> = {
  'Project Manager': 'Runs the job end to end.', 'Contract Administrator': 'Looks after contracts, variations and claims.', 'Site Manager': 'In charge on site each day.',
  Supervisor: 'Oversees the trades and checks work.', Engineer: 'Technical design and checks.', 'Document Controller': 'Keeps drawings and files current.',
  'Project Controls': 'Tracks programme and cost.', 'Trade Contractor': 'An outside trade. Uses a trade place.', Client: 'The person the job is for. Uses a client place.',
};
export const placesLine = (kind: 'Client' | 'Trade', usage: { used: number; limit: number }) => `${kind} places: ${usage.used} of ${usage.limit} used`;
export const placesFull = (usage: { used: number; limit: number }) => usage.limit > 0 && usage.used >= usage.limit;
export const REMOVE_CONFIRM = 'They will lose access to this project. Their past tasks, comments and documents stay in the project history.';

export function createProjectTeamApi(client: ApiClient) {
  const base = (projectId: string | number) => `/projects/${encodeURIComponent(String(projectId))}`;
  return {
    team: async (projectId: string | number) => teamFromApi(await client.get<unknown>(`${base(projectId)}/team`)),
    /** Null when the reply has no client and trade figures, so the places meter is simply left out. */
    guestUsage: async (projectId: string | number): Promise<GuestUsage | null> => { const reply = await client.get<GuestUsage | null>(`${base(projectId)}/guest-usage`); return typeof reply?.clients?.limit === 'number' && typeof reply?.trades?.limit === 'number' ? reply : null; },
    /** user_id must be a number; role is one of TEAM_ROLES. */
    add: (projectId: string | number, userId: string, role: string) => client.post<unknown>(`${base(projectId)}/team`, { user_id: Number(userId), role }),
    /** People in the signed-in company who can be added to a project. */
    companyPeople: async () => teamFromApi(await client.get<unknown>('/organisation-users/')),
    remove: (projectId: string | number, userId: string) => client.delete<unknown>(`${base(projectId)}/team/${encodeURIComponent(userId)}`),
  };
}

export type InvitationReply = { email_sent?: boolean | null; token?: string | null; invite_token?: string | null; success?: boolean; message?: string | null };
export const inviteLink = (site: string, token: string) => `${site.replace(/\/+$/, '')}/accept-invite?token=${encodeURIComponent(token)}`;
/** "Invitation emailed to …", or the copy-the-link fallback when the email could not be sent. */
export function inviteOutcome(reply: InvitationReply | null | undefined, email: string, site: string): { emailed: boolean; message: string; link: string | null } {
  const token = reply?.token ?? reply?.invite_token ?? '';
  if (reply?.email_sent === false) return { emailed: false, message: "We couldn't email it. Copy the invite link instead", link: token ? inviteLink(site, token) : null };
  return { emailed: true, message: `Invitation emailed to ${email}`, link: null };
}
export const createInvitation = (client: ApiClient, email: string, role: string) => client.post<InvitationReply>('/invitations/', { email, role });
