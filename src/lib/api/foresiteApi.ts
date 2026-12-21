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

/** Document files: every stored file is a numbered version of a document. */
export type ApiDocumentVersion = { version_number: number; revision_label?: string | null; note?: string | null; original_filename: string; content_type?: string | null; size_bytes: number; sha256?: string | null; uploaded_by_user_id?: ApiId | null; uploaded_at?: string | null };
export type ApiDocument = { document_id: ApiId; organisation_id?: ApiId | null; project_id: ApiId; owner_user_id?: ApiId | null; title: string; category?: string | null; status?: string | null; tags?: string | null; notes?: string | null; share_with_client?: boolean | null; share_with_trade?: boolean | null; created_at?: string | null; updated_at?: string | null; current_version?: ApiDocumentVersion | null };
export type DocumentCreateBody = { project_id: ApiId; title: string; category?: string; notes?: string };
export type UploadStartBody = { filename: string; size_bytes: number; revision_label?: string; note?: string };
/** Where the browser sends the file itself: a form POST to `url` with `fields` first and the file last. */
export type UploadSlot = { upload_id: ApiId; method: string; url: string; fields: Record<string, string>; file_field: string; max_bytes: number; expires_at: string };
export type ApiUpgrade = { code?: string; label?: string; description?: string; message?: string };
export type ApiDocumentVersions = { versions: ApiDocumentVersion[]; older_versions_hidden?: number | null; upgrade?: ApiUpgrade | null };
/** A short-lived link: asked for on every click and never kept. */
export type ApiDownload = { url: string; expires_at?: string | null; filename?: string | null; version_number?: number | null; size_bytes?: number | null };
export type ApiStorage = { organisation_id: ApiId; plan?: string | null; used_bytes: number; allowance_bytes: number | null; percent_used: number | null };

export function createDocumentsApi(client: ApiClient) {
  const doc = (id: ApiId) => path('documents', id);
  return {
    list: async () => unwrapList<ApiDocument>(await client.get<unknown>(path('documents')), 'documents'),
    listForProject: async (projectId: ApiId) => unwrapList<ApiDocument>(await client.get<unknown>(`${path('projects', projectId)}/documents`), 'documents'),
    get: (id: ApiId) => client.get<ApiDocument>(doc(id)),
    create: (body: DocumentCreateBody) => client.post<ApiDocument>(path('documents'), body),
    startUpload: (id: ApiId, body: UploadStartBody) => client.post<UploadSlot>(`${doc(id)}/versions/uploads`, body),
    completeUpload: (id: ApiId, uploadId: ApiId) => client.post<ApiDocumentVersion>(`${doc(id)}/versions/uploads/${encodeURIComponent(String(uploadId))}/complete`, {}),
    versions: (id: ApiId) => client.get<ApiDocumentVersions>(`${doc(id)}/versions`),
    download: (id: ApiId) => client.get<ApiDownload>(`${doc(id)}/download`),
    downloadVersion: (id: ApiId, version: number) => client.get<ApiDownload>(`${doc(id)}/versions/${encodeURIComponent(String(version))}/download`),
    storage: () => client.get<ApiStorage>('/organisation/storage'),
  };
}
export type DocumentsApi = ReturnType<typeof createDocumentsApi>;
export type { ApiId };
