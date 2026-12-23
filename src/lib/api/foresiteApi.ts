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

/** Defects: reported, fixed by a trade with a photo, then signed off by the builder (and the client when required). */
export type DefectPriority = 'low' | 'medium' | 'high' | 'critical';
export type DefectStatus = 'open' | 'in_progress' | 'fixed' | 'closed';
export type DefectAction = 'edit' | 'delete' | 'mark_fixed' | 'approve' | 'send_back';
export type ApiDefect = {
  defect_id: ApiId; project_id: ApiId; title: string; description?: string | null; area?: string | null; specific_location?: string | null; defect_type?: string | null;
  priority: DefectPriority; status: DefectStatus; reported_by_user_id?: ApiId | null; reported_at?: string | null; assigned_org_id?: ApiId | null; assigned_user_id?: ApiId | null;
  target_completion?: string | null; due_date?: string | null; days_overdue?: number | null; fix_description?: string | null; fixed_at?: string | null;
  builder_approved_at?: string | null; client_approved_at?: string | null; client_approval_required?: boolean | null; closed_at?: string | null; photo_count?: number | null;
  /** What the signed-in person may do with this defect. Buttons follow this list, never the role. */
  actions?: DefectAction[] | null;
};
export type ApiDefectSummary = { overdue_7_days: number; overdue_14_days: number; critical: number; awaiting_signoff: number; open_total: number };
export type DefectBody = { project_id?: ApiId; title?: string; description?: string | null; area?: string | null; specific_location?: string | null; defect_type?: string | null; priority?: DefectPriority; assigned_org_id?: ApiId | null; assigned_user_id?: ApiId | null; target_completion?: string | null; status?: 'open' | 'in_progress' };
export type DefectEventKind = 'reported' | 'assigned' | 'marked_fixed' | 'approved_builder' | 'approved_client' | 'sent_back' | 'closed';
export type ApiDefectEvent = { event_id: ApiId; kind: DefectEventKind | string; user_id?: ApiId | null; note?: string | null; created_at?: string | null };
export type DefectPhotoKind = 'report' | 'fix';
/** `url` lasts five minutes: asked for again whenever a photo is shown and never kept. */
export type ApiDefectPhoto = { photo_id: ApiId; kind: DefectPhotoKind; filename: string; size_bytes?: number | null; uploaded_at?: string | null; url: string; expires_at?: string | null };
export type DefectListQuery = { projectId?: ApiId | undefined; status?: string | undefined; assignedToMe?: boolean | undefined };

export function defectListPath(query: DefectListQuery = {}): string {
  const params = new URLSearchParams();
  if (query.projectId !== undefined && query.projectId !== '') params.set('project_id', String(query.projectId));
  if (query.status) params.set('status', query.status);
  if (query.assignedToMe) params.set('assigned_to_me', 'true');
  const text = params.toString();
  return text ? `/defects?${text}` : '/defects';
}

export function createDefectsApi(client: ApiClient) {
  const one = (id: ApiId) => path('defects', id);
  return {
    list: async (query: DefectListQuery = {}) => unwrapList<ApiDefect>(await client.get<unknown>(defectListPath(query)), 'defects'),
    listForProject: async (projectId: ApiId) => unwrapList<ApiDefect>(await client.get<unknown>(`${path('projects', projectId)}/defects`), 'defects'),
    summary: (projectId?: ApiId) => client.get<ApiDefectSummary>(projectId === undefined || projectId === '' ? '/defects/summary' : `/defects/summary?project_id=${encodeURIComponent(String(projectId))}`),
    get: (id: ApiId) => client.get<ApiDefect>(one(id)),
    create: (body: DefectBody) => client.post<ApiDefect>(path('defects'), body),
    update: (id: ApiId, body: DefectBody) => client.put<ApiDefect>(one(id), body),
    remove: (id: ApiId) => client.delete<unknown>(one(id)),
    markFixed: (id: ApiId, fixDescription: string) => client.post<ApiDefect>(`${one(id)}/mark-fixed`, { fix_description: fixDescription }),
    approve: (id: ApiId) => client.post<ApiDefect>(`${one(id)}/approve`, {}),
    sendBack: (id: ApiId, reason: string) => client.post<ApiDefect>(`${one(id)}/send-back`, { reason }),
    history: async (id: ApiId) => unwrapList<ApiDefectEvent>(await client.get<unknown>(`${one(id)}/history`), 'history'),
    photos: async (id: ApiId) => unwrapList<ApiDefectPhoto>(await client.get<unknown>(`${one(id)}/photos`), 'photos'),
    startPhotoUpload: (id: ApiId, body: { filename: string; size_bytes: number; kind: DefectPhotoKind }) => client.post<UploadSlot>(`${one(id)}/photos/uploads`, body),
    completePhotoUpload: (id: ApiId, uploadId: ApiId) => client.post<unknown>(`${one(id)}/photos/uploads/${encodeURIComponent(String(uploadId))}/complete`, {}),
    /** Companies taking part in a project; the reply is read by companiesFromApi. */
    projectOrganisations: (projectId: ApiId) => client.get<unknown>(`${path('projects', projectId)}/organisations`),
  };
}
export type DefectsApi = ReturnType<typeof createDefectsApi>;

/** Trade compliance: trades keep insurance, licences, tickets and SWMS; builders review them and set what each project needs. */
export type ApiComplianceType = { doc_type: string; label: string; per_project?: boolean | null };
export type ComplianceExpiry = 'no_expiry' | 'valid' | 'expiring_soon' | 'expired';
export type ComplianceReview = { reviewing_org_id?: ApiId | null; reviewing_org_name?: string | null; status: 'approved' | 'rejected' | string; reason?: string | null; reviewed_at?: string | null };
export type ApiComplianceDocument = {
  document_id: ApiId; owner_org_id?: ApiId | null; owner_name?: string | null; doc_type: string; label?: string | null; title?: string | null; document_number?: string | null;
  issued_at?: string | null; expires_at?: string | null; project_id?: ApiId | null; file_status?: string | null; filename?: string | null; size_bytes?: number | null; uploaded_at?: string | null;
  expiry?: ComplianceExpiry | string | null; days_left?: number | null; flag_days_left?: number | null; reviews?: ComplianceReview[] | null;
  /** Only present for a builder looking at a trade's document: the builder's own review. */
  review_status?: 'pending' | 'approved' | 'rejected' | string | null;
};
export type ComplianceDocumentBody = { doc_type?: string; title?: string | null; document_number?: string | null; issued_at?: string | null; expires_at?: string | null; project_id?: ApiId | null };
export type ComplianceState = 'ok' | 'expiring_soon' | 'pending_review' | 'expired' | 'rejected' | 'missing';
export type ApiComplianceItem = { doc_type: string; label?: string | null; state: ComplianceState | string; document_id?: ApiId | null; expires_at?: string | null; expiry?: string | null; days_left?: number | null; flag_days_left?: number | null };
export type ApiTradeCompliance = { organisation_id: ApiId; name?: string | null; compliant?: boolean | null; missing?: string[] | null; overridden?: boolean | null; items?: ApiComplianceItem[] | null };
export type ApiProjectCompliance = { project_id?: ApiId; trades?: ApiTradeCompliance[] | null };
export type ApiRequirement = { doc_type: string; label?: string | null; required?: boolean | null };
export type ApiRequirements = { project_id?: ApiId; customised?: boolean | null; requirements?: ApiRequirement[] | null };
export type ApiMyRequirements = {
  builders: { builder_org_id: ApiId; builder_name: string; projects: { project_id: ApiId; project_name: string; required: { doc_type: string; label: string }[] }[] }[];
  required_anywhere: { doc_type: string; label: string }[];
};
export type ApiOverride = { missing?: string[] | null; reason?: string | null; approved_by?: unknown; created_at?: string | null };

export function createComplianceApi(client: ApiClient) {
  const one = (id: ApiId) => `/compliance/documents/${encodeURIComponent(String(id))}`;
  const project = (id: ApiId) => path('projects', id);
  const org = (projectId: ApiId, orgId: ApiId) => `${project(projectId)}/compliance/${encodeURIComponent(String(orgId))}`;
  return {
    types: async () => unwrapList<ApiComplianceType>(await client.get<unknown>('/compliance/types'), 'types'),
    myRequirements: () => client.get<ApiMyRequirements>('/compliance/my-requirements'),
    documents: async (docType?: string) => unwrapList<ApiComplianceDocument>(await client.get<unknown>(docType ? `/compliance/documents?doc_type=${encodeURIComponent(docType)}` : '/compliance/documents'), 'documents'),
    document: (id: ApiId) => client.get<ApiComplianceDocument>(one(id)),
    createDocument: (body: ComplianceDocumentBody) => client.post<ApiComplianceDocument>('/compliance/documents', body),
    updateDocument: (id: ApiId, body: ComplianceDocumentBody) => client.put<ApiComplianceDocument>(one(id), body),
    removeDocument: (id: ApiId) => client.delete<unknown>(one(id)),
    startUpload: (id: ApiId, body: { filename: string; size_bytes: number }) => client.post<UploadSlot>(`${one(id)}/uploads`, body),
    completeUpload: (id: ApiId, uploadId: ApiId) => client.post<ApiComplianceDocument>(`${one(id)}/uploads/${encodeURIComponent(String(uploadId))}/complete`, {}),
    /** A five-minute link: asked for on every click and never kept. */
    download: (id: ApiId) => client.get<ApiDownload>(`${one(id)}/download`),
    reviewQueue: async () => unwrapList<ApiComplianceDocument>(await client.get<unknown>('/compliance/review-queue'), 'documents'),
    review: (id: ApiId, body: { decision: 'approved' | 'rejected'; reason?: string }) => client.post<unknown>(`${one(id)}/review`, body),
    expiring: async (days = 30) => unwrapList<ApiComplianceDocument>(await client.get<unknown>(`/compliance/expiring?days=${encodeURIComponent(String(days))}`), 'documents'),
    requirements: (projectId: ApiId) => client.get<ApiRequirements>(`${project(projectId)}/compliance-requirements`),
    /** Every ticked type is sent; any type left out becomes not required. */
    saveRequirements: (projectId: ApiId, requirements: { doc_type: string; required: boolean }[]) => client.put<ApiRequirements>(`${project(projectId)}/compliance-requirements`, { requirements }),
    projectCompliance: (projectId: ApiId) => client.get<ApiProjectCompliance>(`${project(projectId)}/compliance`),
    override: (projectId: ApiId, orgId: ApiId, reason: string) => client.post<unknown>(`${org(projectId, orgId)}/override`, { reason }),
    overrides: async (projectId: ApiId, orgId: ApiId) => unwrapList<ApiOverride>(await client.get<unknown>(`${org(projectId, orgId)}/overrides`), 'overrides'),
  };
}
/** The sample adapter keeps its existing calls; myRequirements is live-only. */
export type ComplianceApi = Omit<ReturnType<typeof createComplianceApi>, 'myRequirements'>;
