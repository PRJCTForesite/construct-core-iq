/** Document file rules for live mode: what may be uploaded, how the file reaches storage, and how versions are worded. */
import { ApiError, apiErrorDetail, isApiErrorCode } from '@/lib/api/apiClient';
import type { ApiDocumentVersion, ApiId, ApiStorage, ApiUpgrade, DocumentsApi, UploadSlot } from '@/lib/api/foresiteApi';

export const MAX_FILE_BYTES = 250 * 1024 * 1024;
export const ALLOWED_EXTENSIONS = ['pdf', 'dwg', 'dxf', 'ifc', 'jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt', 'zip'] as const;
export const FILE_ACCEPT = ALLOWED_EXTENSIONS.map(ext => `.${ext}`).join(',');
export const NO_UPLOAD_PERMISSION = "You don't have permission to upload documents on this project.";
const CONTENTS_MISMATCH = "The file's contents don't match its type, so it was not accepted.";

export const fileExtension = (name: string) => { const dot = name.lastIndexOf('.'); return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''; };
/** Null when the file may be uploaded, otherwise the message to show. */
export function checkFile(file: { name: string; size: number }): string | null {
  const ext = fileExtension(file.name);
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(ext)) return `${ext ? `.${ext} files` : 'Files without a type'} can't be uploaded. Use one of: ${ALLOWED_EXTENSIONS.join(', ')}.`;
  if (file.size > MAX_FILE_BYTES) return `This file is ${formatBytes(file.size)}. The largest file you can upload is 250 MB.`;
  if (file.size <= 0) return 'This file is empty, so there is nothing to upload.';
  return null;
}

/** KB below 1 MB, MB below 1 GB, then GB. */
export function formatBytes(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (mb < 1024) return `${mb.toFixed(1)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}
/** Storage totals are worded in MB or GB only. */
export const formatStorage = (bytes: number) => (bytes < 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : formatBytes(bytes));
export function formatDay(value: string | null | undefined): string {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}
export const versionLabel = (version: Pick<ApiDocumentVersion, 'version_number' | 'revision_label'>) => version.revision_label?.trim() || `v${version.version_number}`;
/** "Rev B · plans.pdf · 1.2 MB · 3 Dec 2026" */
export const versionLine = (version: ApiDocumentVersion) => [versionLabel(version), version.original_filename, formatBytes(version.size_bytes), formatDay(version.uploaded_at)].filter(Boolean).join(' · ');
export const hiddenVersionsLine = (hidden: number) => `${hidden} earlier version${hidden === 1 ? ' is' : 's are'} available with Participant Pro`;

/** "of 5.00 GB (12%)", or the no-allowance wording. */
export function storageAllowanceLine(storage: Pick<ApiStorage, 'allowance_bytes' | 'percent_used'>): string {
  if (storage.allowance_bytes == null) return 'No allowance set for your plan';
  const percent = storage.percent_used == null ? '' : ` (${Math.round(storage.percent_used * 10) / 10}%)`;
  return `of ${formatStorage(storage.allowance_bytes)}${percent}`;
}

/** A slot address that starts with "/" belongs to the Foresite server itself. */
export function slotUrl(url: string, apiUrl: string): string { return url.startsWith('/') ? `${apiUrl.replace(/\/+$/, '')}${url}` : url; }
/** The slot's own fields go first and the file last, under the name the slot asks for. */
export function buildUploadForm(slot: Pick<UploadSlot, 'fields' | 'file_field'>, file: Blob, filename: string): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(slot.fields ?? {})) form.append(key, value);
  form.append(slot.file_field || 'file', file, filename);
  return form;
}

export type SendFile = (slot: UploadSlot, file: File, apiUrl: string, onProgress?: (percent: number) => void) => Promise<void>;
/** Sends the file straight to storage. No Authorization header: the slot carries its own permission. */
export const sendToSlot: SendFile = (slot, file, apiUrl, onProgress) => new Promise((resolve, reject) => {
  const request = new XMLHttpRequest();
  request.open((slot.method || 'POST').toUpperCase(), slotUrl(slot.url, apiUrl));
  request.upload.onprogress = event => { if (event.lengthComputable && event.total > 0) onProgress?.(Math.min(100, Math.round((event.loaded / event.total) * 100))); };
  request.onload = () => {
    if (request.status >= 200 && request.status < 300) { onProgress?.(100); resolve(); return; }
    let detail: unknown;
    try { const body: unknown = JSON.parse(request.responseText); detail = body && typeof body === 'object' && 'detail' in body ? (body as { detail: unknown }).detail : undefined; } catch { /* storage replies are not JSON */ }
    const message = typeof detail === 'string' ? detail : detail && typeof detail === 'object' && typeof (detail as { message?: unknown }).message === 'string' ? (detail as { message: string }).message : `The file could not be sent to storage (${request.status}). Please try again.`;
    reject(new ApiError(message, request.status, detail));
  };
  request.onerror = () => reject(new ApiError('The file could not be sent. Check your connection and try again.', 0));
  request.onabort = () => reject(new ApiError('The upload was cancelled.', 0));
  request.send(buildUploadForm(slot, file, file.name));
});

export type UploadOptions = { revisionLabel?: string; note?: string; onProgress?: (percent: number) => void; send?: SendFile };
/** Reserve a slot, send the file, then confirm. A "file not uploaded" reply sends the file once more. */
export async function uploadDocumentFile(api: Pick<DocumentsApi, 'startUpload' | 'completeUpload'>, apiUrl: string, documentId: ApiId, file: File, options: UploadOptions = {}): Promise<ApiDocumentVersion> {
  const problem = checkFile(file);
  if (problem) throw new ApiError(problem, 0);
  const send = options.send ?? sendToSlot;
  const label = options.revisionLabel?.trim();
  const note = options.note?.trim();
  const slot = await api.startUpload(documentId, { filename: file.name, size_bytes: file.size, ...(label ? { revision_label: label } : {}), ...(note ? { note } : {}) });
  await send(slot, file, apiUrl, options.onProgress);
  try { return await api.completeUpload(documentId, slot.upload_id); }
  catch (error) {
    if (!isApiErrorCode(error, 409, 'file_not_uploaded')) throw error;
    await send(slot, file, apiUrl, options.onProgress);
    return api.completeUpload(documentId, slot.upload_id);
  }
}

/** The sentence shown beside an upload that failed; never the raw object. */
export function uploadErrorMessage(error: unknown): string {
  const fallback = 'The file could not be uploaded. Please try again.';
  if (!(error instanceof ApiError)) return error instanceof Error && error.message ? error.message : fallback;
  if (error.status === 403) return NO_UPLOAD_PERMISSION;
  const detail = apiErrorDetail(error);
  if (detail?.message) return detail.message;
  if (detail?.code === 'file_contents_mismatch') return CONTENTS_MISMATCH;
  return typeof error.message === 'string' && error.message && !error.message.includes('[object') ? error.message : fallback;
}
/** The Participant Pro details from a 402 reply, or null when the error is something else. */
export function upgradeFromError(error: unknown): ApiUpgrade | null {
  if (!(error instanceof ApiError) || error.status !== 402) return null;
  const detail = apiErrorDetail(error);
  return detail && detail.code !== 'subscription_required' ? detail : null;
}
