/** Defect rules for live mode: wording, filters, sign-off, photo checks and how a photo reaches storage. */
import { ApiError, apiErrorDetail, isApiErrorCode } from '@/lib/api/apiClient';
import type { ApiDefect, ApiDefectEvent, ApiDefectSummary, ApiId, DefectAction, DefectBody, DefectPhotoKind, DefectPriority, DefectsApi, DefectStatus } from '@/lib/api/foresiteApi';
import { fileExtension, formatBytes, formatDay, MAX_FILE_BYTES, sendToSlot, type SendFile } from './documentFiles';

export type ChipTone = 'good' | 'warn' | 'bad' | 'info' | 'muted' | 'accent';
export const DEFECT_PRIORITIES: readonly DefectPriority[] = ['low', 'medium', 'high', 'critical'];
/** Low grey, medium blue, high orange, critical red. */
export const PRIORITY_CHIP: Record<DefectPriority, { label: string; tone: ChipTone; hint: string }> = {
  low: { label: 'Low', tone: 'muted', hint: 'Cosmetic. Fix when convenient.' },
  medium: { label: 'Medium', tone: 'info', hint: 'Needs fixing soon.' },
  high: { label: 'High', tone: 'warn', hint: 'Holding up other work.' },
  critical: { label: 'Critical', tone: 'bad', hint: 'Safety or major damage.' },
};
export const priorityChip = (priority: string | null | undefined) => PRIORITY_CHIP[(priority ?? '') as DefectPriority] ?? { label: priority || 'No priority', tone: 'muted' as ChipTone, hint: '' };
export const STATUS_CHIP: Record<DefectStatus, { label: string; tone: ChipTone }> = {
  open: { label: 'Open', tone: 'info' },
  in_progress: { label: 'In progress', tone: 'accent' },
  fixed: { label: 'Fixed · awaiting sign-off', tone: 'warn' },
  closed: { label: 'Closed', tone: 'good' },
};
export const statusChip = (status: string | null | undefined) => STATUS_CHIP[(status ?? '') as DefectStatus] ?? { label: status || 'Unknown', tone: 'muted' as ChipTone };
export const STATUS_FILTERS: readonly { value: string; label: string }[] = [{ value: '', label: 'All statuses' }, { value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'fixed', label: 'Fixed' }, { value: 'closed', label: 'Closed' }];

/** The four boxes on the Defects page. The numbers come from GET /defects/summary, never from the browser. */
export type SummaryKey = Exclude<keyof ApiDefectSummary, 'open_total'>;
export const SUMMARY_BOXES: readonly { key: SummaryKey; label: string }[] = [
  { key: 'overdue_7_days', label: 'Overdue 7+ days' }, { key: 'overdue_14_days', label: 'Overdue 14+ days' },
  { key: 'critical', label: 'Critical' }, { key: 'awaiting_signoff', label: 'Awaiting sign-off' },
];
export const summaryKeyFromLabel = (label: string | undefined) => SUMMARY_BOXES.find(box => box.label === label)?.key ?? null;
export const summaryCount = (summary: Partial<ApiDefectSummary> | null | undefined, key: keyof ApiDefectSummary) => { const value = summary?.[key]; return typeof value === 'number' && Number.isFinite(value) ? value : 0; };
export const daysOverdue = (defect: Pick<ApiDefect, 'days_overdue'>) => (typeof defect.days_overdue === 'number' && defect.days_overdue > 0 ? Math.floor(defect.days_overdue) : 0);
export const overdueTag = (days: number) => `${days} day${days === 1 ? '' : 's'} overdue`;
const isActive = (defect: Pick<ApiDefect, 'status'>) => defect.status === 'open' || defect.status === 'in_progress';
/** Which rows a clicked summary box keeps. 14+ days is part of 7+ days because the server counts it that way. */
export function matchesSummary(defect: ApiDefect, key: SummaryKey): boolean {
  if (key === 'overdue_7_days') return daysOverdue(defect) >= 7;
  if (key === 'overdue_14_days') return daysOverdue(defect) >= 14;
  if (key === 'critical') return defect.priority === 'critical' && defect.status !== 'closed';
  return defect.status === 'fixed';
}
/** Open and in-progress defects, oldest due date first; defects with no due date go last. */
export function mostOverdueFirst(defects: readonly ApiDefect[]): ApiDefect[] {
  return defects.filter(isActive).sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999'));
}

/** For short lists: the most overdue defect first, then the nearest due date; defects with no due date go last. */
export function overdueFirst(defects: readonly ApiDefect[]): ApiDefect[] {
  return [...defects].sort((a, b) => daysOverdue(b) - daysOverdue(a) || (a.due_date || '9999').localeCompare(b.due_date || '9999'));
}
/** Inside the Trade and Client Portals a defect never offers Delete, whatever the server lists. */
export function portalDefect<T extends Pick<ApiDefect, 'actions'>>(defect: T): T {
  return { ...defect, actions: (defect.actions ?? []).filter(action => action !== 'delete') };
}

export const can = (defect: Pick<ApiDefect, 'actions'> | null | undefined, action: DefectAction) => Boolean(defect?.actions?.includes(action));
export const locationLine = (defect: Pick<ApiDefect, 'area' | 'specific_location'>) => [defect.area, defect.specific_location].map(part => (part ?? '').trim()).filter(Boolean).join(' · ');

/** Who has approved a fixed defect and who is still needed. */
export function signOff(defect: Pick<ApiDefect, 'builder_approved_at' | 'client_approved_at' | 'client_approval_required'>) {
  const builder = Boolean(defect.builder_approved_at);
  const clientNeeded = defect.client_approval_required === true;
  const client = Boolean(defect.client_approved_at);
  const missing = [...(builder ? [] : ['the builder']), ...(clientNeeded && !client ? ['the client'] : [])];
  return { builder, client, clientNeeded, waiting: missing.length ? `Waiting for ${missing.join(' and ')} to approve.` : 'Everyone needed has approved.' };
}

/** One plain-English line per history event; the reason or fix description sits underneath. */
export function historyLine(event: Pick<ApiDefectEvent, 'kind' | 'note' | 'user_id'>, nameOf: (userId: ApiId) => string | undefined = () => undefined): { title: string; note: string } {
  const who = event.user_id == null ? '' : nameOf(event.user_id) ?? '';
  const by = who ? ` by ${who}` : '';
  const note = (event.note ?? '').trim();
  switch (event.kind) {
    case 'reported': return { title: `Reported${by}`, note };
    case 'assigned': return { title: `Assigned${by}`, note };
    case 'marked_fixed': return { title: `Marked as fixed${by}`, note };
    case 'approved_builder': return { title: who ? `Fix approved by ${who} (builder)` : 'Fix approved by the builder', note };
    case 'approved_client': return { title: who ? `Fix approved by ${who} (client)` : 'Fix approved by the client', note };
    case 'sent_back': return { title: `Sent back${by}`, note: note ? `Reason: ${note}` : '' };
    case 'closed': return { title: 'Closed', note };
    default: return { title: String(event.kind || 'Update').replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase()), note };
  }
}
export function formatMoment(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
export { formatBytes, formatDay };

/** The sentence shown for a failed defect request: detail.message when the server sends an object, never "[object Object]". */
export function defectErrorMessage(error: unknown, fallback = 'That did not work. Please try again.'): string {
  if (!(error instanceof ApiError)) return error instanceof Error && error.message && !error.message.includes('[object') ? error.message : fallback;
  const detail = apiErrorDetail(error);
  if (detail?.message) return detail.message;
  if (typeof error.detail === 'string' && error.detail.trim()) return error.detail;
  if (error.status === 403) return "You don't have permission to do that on this defect.";
  return error.message && !error.message.includes('[object') ? error.message : fallback;
}

export const MIN_REASON = 3;
export const sendBackIssue = (reason: string) => (reason.trim().length >= MIN_REASON ? null : 'Say why it is going back, in at least 3 characters.');
/** Null when "Mark as fixed" may be saved; otherwise what is still missing. */
export function markFixedBlocked(description: string, photoCount: number): string | null {
  const text = description.trim().length > 0, photo = photoCount > 0;
  if (text && photo) return null;
  return !text && !photo ? 'Add a description and a photo of the fix.' : !text ? 'Describe what was fixed.' : 'Add a photo of the fix.';
}

export const PHOTO_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'] as const;
export const PHOTO_ACCEPT = PHOTO_EXTENSIONS.map(ext => `.${ext}`).join(',');
/** Null when the photo may be uploaded, otherwise the message to show. */
export function checkPhoto(file: { name: string; size: number }): string | null {
  const ext = fileExtension(file.name);
  if (!(PHOTO_EXTENSIONS as readonly string[]).includes(ext)) return `${ext ? `.${ext} files` : 'Files without a type'} can't be added as a photo. Use one of: ${PHOTO_EXTENSIONS.join(', ')}.`;
  if (file.size > MAX_FILE_BYTES) return `This photo is ${formatBytes(file.size)}. The largest photo you can upload is 250 MB.`;
  if (file.size <= 0) return 'This photo is empty, so there is nothing to upload.';
  return null;
}
export type PhotoUploadOptions = { onProgress?: (percent: number) => void; send?: SendFile };
/** Reserve a slot, send the photo straight to it, then confirm. A "file not uploaded" reply sends it once more. */
export async function uploadDefectPhoto(api: Pick<DefectsApi, 'startPhotoUpload' | 'completePhotoUpload'>, apiUrl: string, defectId: ApiId, file: File, kind: DefectPhotoKind, options: PhotoUploadOptions = {}): Promise<void> {
  const problem = checkPhoto(file);
  if (problem) throw new ApiError(problem, 0);
  const send = options.send ?? sendToSlot;
  const slot = await api.startPhotoUpload(defectId, { filename: file.name, size_bytes: file.size, kind });
  await send(slot, file, apiUrl, options.onProgress);
  try { await api.completePhotoUpload(defectId, slot.upload_id); }
  catch (error) {
    if (!isApiErrorCode(error, 409, 'file_not_uploaded')) throw error;
    await send(slot, file, apiUrl, options.onProgress);
    await api.completePhotoUpload(defectId, slot.upload_id);
  }
}

/** What the signed-in person is on this account. Only decides Create and Assign; every other button follows `actions`. */
export type DefectViewer = 'staff' | 'trade' | 'client';
export function defectViewer(role: string | null | undefined): DefectViewer { const r = (role ?? '').toLowerCase(); return r.includes('trade') ? 'trade' : r.includes('client') ? 'client' : 'staff'; }

export type ProjectCompany = { id: string; name: string; kind: 'trade' | 'client' | 'other' };
const str = (value: unknown) => (typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : '');
/** Reads the companies on a project whether they arrive as a bare list or wrapped, with whichever field names are present. */
export function companiesFromApi(value: unknown): ProjectCompany[] {
  const body = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;
  const rows = Array.isArray(value) ? value : body ? (['organisations', 'project_organisations', 'companies', 'items', 'data'].map(key => body[key]).find(Array.isArray) as unknown[] | undefined) ?? [] : [];
  return rows.flatMap(row => {
    if (!row || typeof row !== 'object') return [];
    const r = row as Record<string, unknown>;
    const nested = r['organisation'] && typeof r['organisation'] === 'object' ? r['organisation'] as Record<string, unknown> : {};
    const id = str(r['organisation_id'] ?? r['org_id'] ?? nested['organisation_id'] ?? nested['id'] ?? r['id']);
    if (!id) return [];
    const name = str(r['organisation_name'] ?? r['name'] ?? r['company_name'] ?? nested['organisation_name'] ?? nested['name']) || `Company ${id}`;
    const role = [r['role'], r['relationship'], r['kind'], r['type'], r['organisation_type'], r['participant_type'], nested['organisation_type']].map(str).join(' ').toLowerCase();
    return [{ id, name, kind: role.includes('trade') || role.includes('subcontract') ? 'trade' : role.includes('client') ? 'client' : 'other' }];
  });
}
/** The companies a defect may be assigned to: the trades on the project. */
export function tradeCompanies(companies: readonly ProjectCompany[]): ProjectCompany[] {
  const trades = companies.filter(company => company.kind === 'trade');
  // When the server does not say which kind each company is, offer them all; it refuses a wrong choice with a message.
  return trades.length || companies.some(company => company.kind !== 'other') ? trades : [...companies];
}

export type DefectForm = { projectId: string; title: string; description: string; area: string; specificLocation: string; priority: DefectPriority; assignedOrgId: string; targetCompletion: string; status: 'open' | 'in_progress' };
export const emptyDefectForm = (projectId = ''): DefectForm => ({ projectId, title: '', description: '', area: '', specificLocation: '', priority: 'medium', assignedOrgId: '', targetCompletion: '', status: 'open' });
export function formFromDefect(defect: ApiDefect): DefectForm {
  return { projectId: String(defect.project_id), title: defect.title, description: defect.description ?? '', area: defect.area ?? '', specificLocation: defect.specific_location ?? '', priority: DEFECT_PRIORITIES.includes(defect.priority) ? defect.priority : 'medium', assignedOrgId: defect.assigned_org_id == null ? '' : String(defect.assigned_org_id), targetCompletion: (defect.target_completion ?? '').slice(0, 10), status: defect.status === 'in_progress' ? 'in_progress' : 'open' };
}
const idValue = (text: string): ApiId => (/^\d+$/.test(text) ? Number(text) : text);
/** A new defect: only what was filled in. Clients cannot assign, so `assign` is left off for them. */
export function createBody(form: DefectForm, assign: boolean): DefectBody {
  return {
    project_id: idValue(form.projectId), title: form.title.trim(), priority: form.priority,
    ...(form.description.trim() ? { description: form.description.trim() } : {}), ...(form.area.trim() ? { area: form.area.trim() } : {}), ...(form.specificLocation.trim() ? { specific_location: form.specificLocation.trim() } : {}),
    ...(assign && form.assignedOrgId ? { assigned_org_id: idValue(form.assignedOrgId) } : {}), ...(form.targetCompletion ? { target_completion: form.targetCompletion } : {}),
  };
}
/** An edit sends only what changed; a cleared date or company is sent as null. Status is offered only while open or in progress. */
export function updateBody(before: ApiDefect, form: DefectForm, assign: boolean): DefectBody {
  const was = formFromDefect(before);
  const body: DefectBody = {};
  if (form.title.trim() !== was.title.trim()) body.title = form.title.trim();
  if (form.description.trim() !== was.description.trim()) body.description = form.description.trim();
  if (form.area.trim() !== was.area.trim()) body.area = form.area.trim();
  if (form.specificLocation.trim() !== was.specificLocation.trim()) body.specific_location = form.specificLocation.trim();
  if (form.priority !== before.priority) body.priority = form.priority;
  if (assign && form.assignedOrgId !== was.assignedOrgId) body.assigned_org_id = form.assignedOrgId ? idValue(form.assignedOrgId) : null;
  if (form.targetCompletion !== was.targetCompletion) body.target_completion = form.targetCompletion || null;
  if ((before.status === 'open' || before.status === 'in_progress') && form.status !== before.status) body.status = form.status;
  return body;
}
export const defectFormIssues = (form: DefectForm) => ({ title: form.title.trim() ? null : 'Say what the defect is, in a few words.', project: form.projectId ? null : 'Choose which project this defect is on.' });
