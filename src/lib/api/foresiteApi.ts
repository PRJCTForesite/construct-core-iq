import type { ApiClient } from './apiClient';
import { unwrapList, type ApiId, type ApiProject, type ApiTask, type ProjectPayload, type TaskPayload } from './serializers';
import type { DashboardLayout } from '@/lib/workspace-preferences';

/** Confirmed FastAPI resources: Projects, Tasks and the main dashboard. Other modules stay on mock services. */
const path = (resource: string, id?: ApiId) => (id === undefined ? `/${resource}` : `/${resource}/${encodeURIComponent(String(id))}`);

export function createProjectsApi(client: ApiClient) {
  return {
    list: async () => unwrapList<ApiProject>(await client.get<unknown>(path('projects')), 'projects'),
    get: (id: ApiId) => client.get<ApiProject>(path('projects', id)),
    create: (payload: ProjectPayload) => client.post<ApiProject>(path('projects'), payload),
    update: (id: ApiId, payload: ProjectPayload) => client.put<ApiProject>(path('projects', id), payload),
    remove: (id: ApiId) => client.delete(path('projects', id)),
    progress: (id: ApiId) => client.get<unknown>(`${path('projects', id)}/progress`),
  };
}

export function createTasksApi(client: ApiClient) {
  return {
    list: async () => unwrapList<ApiTask>(await client.get<unknown>(path('tasks')), 'tasks'),
    get: (id: ApiId) => client.get<ApiTask>(path('tasks', id)),
    create: (payload: TaskPayload) => client.post<ApiTask>(path('tasks'), payload),
    update: (id: ApiId, payload: TaskPayload) => client.put<ApiTask>(path('tasks', id), payload),
    remove: (id: ApiId) => client.delete(path('tasks', id)),
    /** The server's own completion: sets the completed date, which its dashboard figures rely on. */
    complete: (id: ApiId) => client.post<unknown>(`${path('tasks', id)}/complete`, {}),
  };
}

export const health = (client: ApiClient) => client.get<unknown>('/health');

export type DashboardSource = 'personal' | 'organisation_default' | 'preset';
/** layout is null when source is "preset": the app then builds the layout from preset_id. */
export type ApiDashboard = { organisation_id?: ApiId | null; role?: string | null; source: DashboardSource; preset_id?: string | null; layout: unknown; collapsed_sections?: string[] | null; updated_at?: string | null };
export type ApiDashboardOverview = { organisation_id?: ApiId | null; as_of?: string | null; scope?: unknown; widgets?: Record<string, unknown> | null };
export type ApiDashboardDefault = { role: string; layout: unknown; updated_by_user_id?: ApiId | null; updated_at?: string | null };
export type DashboardSaveBody = { layout: DashboardLayout; collapsed_sections: string[] };

/** Role names can contain spaces ("Project Manager"), so they are always URL-encoded. */
export const dashboardDefaultPath = (role: string) => `/dashboard/defaults/${encodeURIComponent(role)}`;

export function createDashboardApi(client: ApiClient) {
  return {
    mine: () => client.get<ApiDashboard>('/me/dashboard'),
    saveMine: (body: DashboardSaveBody) => client.put<ApiDashboard>('/me/dashboard', body),
    resetMine: () => client.delete<ApiDashboard>('/me/dashboard'),
    overview: () => client.get<ApiDashboardOverview>('/dashboard/overview'),
    defaults: async () => unwrapList<ApiDashboardDefault>(await client.get<unknown>('/dashboard/defaults'), 'defaults'),
    saveDefault: (role: string, layout: DashboardLayout) => client.put<unknown>(dashboardDefaultPath(role), { layout }),
    removeDefault: (role: string) => client.delete<unknown>(dashboardDefaultPath(role)),
  };
}
export type DashboardApi = ReturnType<typeof createDashboardApi>;
