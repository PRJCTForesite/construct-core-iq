/** Trade compliance rules: status wording and colours, who may do what, file checks, the hire gate and sample records. */
import { ApiError, apiErrorDetail, apiErrorRecord, isApiErrorCode } from '@/lib/api/apiClient';
import type { ApiComplianceDocument, ApiComplianceItem, ApiComplianceType, ApiId, ApiMyRequirements, ApiOverride, ApiProjectCompliance, ApiRequirement, ApiTradeCompliance, ComplianceApi, ComplianceDocumentBody, ComplianceReview, UploadSlot } from '@/lib/api/foresiteApi';
import { formatAuDate, toIsoDay } from '@/lib/form-kit';
import { fileExtension, formatBytes, MAX_FILE_BYTES, sendToSlot, type SendFile } from './documentFiles';
import type { ChipTone } from './defects';

export type Chip = { label: string; tone: ChipTone };
export const COMPLIANCE_TYPES: readonly ApiComplianceType[] = [
  { doc_type: 'public_liability', label: 'Public liability insurance' }, { doc_type: 'workers_comp', label: 'Workers compensation' },
  { doc_type: 'trade_licence', label: 'Trade licence' }, { doc_type: 'white_card', label: 'White card' },
  { doc_type: 'high_risk_ticket', label: 'High risk work ticket' }, { doc_type: 'swms', label: 'SWMS', per_project: true }, { doc_type: 'other', label: 'Other' },
];
const words = (value: string) => value.replace(/_/g, ' ').replace(/^./, letter => letter.toUpperCase());
/** The server's label for a document type, falling back to the built-in names. */
export const typeLabel = (types: readonly ApiComplianceType[], docType: string, own?: string | null) => own?.trim() || types.find(type => type.doc_type === docType)?.label || COMPLIANCE_TYPES.find(type => type.doc_type === docType)?.label || words(docType || 'Document');
export const isPerProject = (types: readonly ApiComplianceType[], docType: string) => Boolean((types.find(type => type.doc_type === docType) ?? COMPLIANCE_TYPES.find(type => type.doc_type === docType))?.per_project);

export const reviewingBuilderName = (review: ComplianceReview) => review.reviewing_org_name?.trim() || (review.reviewing_org_id != null ? `Builder ${review.reviewing_org_id}` : 'Builder');
/** Required types follow the server's union; builder names are deduplicated across projects. */
export function myDocumentTypes(types: readonly ApiComplianceType[], requirements: ApiMyRequirements | null) {
  const seen = new Set<string>();
  const required = (requirements?.required_anywhere ?? []).flatMap(item => {
    if (seen.has(item.doc_type)) return [];
    seen.add(item.doc_type);
    const type = { ...types.find(type => type.doc_type === item.doc_type), doc_type: item.doc_type, label: item.label };
    const builders = new Map<string, string>();
    for (const builder of requirements?.builders ?? []) {
      if (builder.projects.some(project => project.required.some(doc => doc.doc_type === item.doc_type))) builders.set(String(builder.builder_org_id), builder.builder_name);
    }
    return [{ type, builders: [...builders.values()] }];
  });
  const other = types.filter(type => !seen.has(type.doc_type));
  return { required, other, ordered: [...required.map(item => item.type), ...other] };
}

const days = (count: number | null | undefined) => (typeof count === 'number' && Number.isFinite(count) ? Math.max(0, Math.floor(count)) : null);
export const expiresIn = (count: number | null | undefined) => { const left = days(count); return left === null ? 'Expiring soon' : left === 0 ? 'Expires today' : `Expires in ${left} day${left === 1 ? '' : 's'}`; };
/** One required type for one trade on a project: green fine, amber expiring (still fine), grey waiting, red otherwise. */
export function stateChip(state: string | null | undefined, daysLeft?: number | null): Chip {
  switch (state) {
    case 'ok': return { label: 'Valid', tone: 'good' };
    case 'expiring_soon': return { label: expiresIn(daysLeft), tone: 'warn' };
    case 'pending_review': return { label: 'Waiting for review', tone: 'muted' };
    case 'expired': return { label: 'Expired', tone: 'bad' };
    case 'rejected': return { label: 'Rejected', tone: 'bad' };
    case 'missing': return { label: 'Missing', tone: 'bad' };
    default: return { label: state ? words(state) : 'Unknown', tone: 'muted' };
  }
}
const rejection = (doc: Pick<ApiComplianceDocument, 'reviews'>) => (doc.reviews ?? []).find(review => review.status === 'rejected');
/** One document's status. "owner" is the trade looking at its own document; "builder" uses the builder's own review. */
export function documentStatus(doc: ApiComplianceDocument, view: 'owner' | 'builder'): Chip {
  if (doc.file_status && doc.file_status !== 'ready') return { label: 'File needed', tone: 'muted' };
  const rejected = view === 'builder' ? doc.review_status === 'rejected' : Boolean(rejection(doc));
  if (rejected) { const reason = rejection(doc)?.reason?.trim(); return { label: reason ? `Rejected: ${reason}` : 'Rejected', tone: 'bad' }; }
  if (doc.expiry === 'expired') return { label: 'Expired', tone: 'bad' };
  const approved = view === 'builder' ? doc.review_status === 'approved' : (doc.reviews ?? []).some(review => review.status === 'approved');
  if (!approved) return { label: 'Waiting for review', tone: 'muted' };
  if (doc.expiry === 'expiring_soon') return { label: expiresIn(doc.days_left), tone: 'warn' };
  return { label: 'Valid', tone: 'good' };
}
/** Shown on an expired document while builders are still being told about it. */
export const expiredFlag = (doc: Pick<ApiComplianceDocument, 'expiry' | 'flag_days_left'>) => { const left = days(doc.flag_days_left); return doc.expiry === 'expired' && left !== null && left > 0 ? 'Expired: builders are notified for 7 days' : null; };
export const reviewChip = (review: Pick<ComplianceReview, 'status'>): Chip => (review.status === 'approved' ? { label: 'Approved', tone: 'good' } : review.status === 'rejected' ? { label: 'Rejected', tone: 'bad' } : { label: 'Waiting for review', tone: 'muted' });
export function companyChip(trade: Pick<ApiTradeCompliance, 'compliant' | 'overridden'>): Chip {
  return trade.compliant ? { label: 'Compliant', tone: 'good' } : trade.overridden ? { label: 'Overridden', tone: 'info' } : { label: 'Needs attention', tone: 'bad' };
}
export const day = (value: string | null | undefined) => (value ? formatAuDate(value.slice(0, 10)) : '');
export const expiryLine = (doc: Pick<ApiComplianceDocument, 'expires_at' | 'expiry'>) => (doc.expires_at ? `${doc.expiry === 'expired' ? 'Expired' : 'Expires'} ${day(doc.expires_at)}` : 'No expiry date');
export const daysLeftLine = (doc: Pick<ApiComplianceDocument, 'expiry' | 'days_left'>) => { const left = days(doc.days_left); return doc.expiry === 'expired' ? 'Expired' : left === null ? '' : left === 0 ? 'Today' : `${left} day${left === 1 ? '' : 's'} left`; };

/** Owners, Administrators, Project Managers and Supervisors look after their own company's documents. */
const role = (value: string | null | undefined) => (value ?? '').trim().toLowerCase();
export const canManageDocuments = (value: string | null | undefined) => ['owner', 'administrator', 'project manager', 'supervisor'].includes(role(value));
/** Owners, Administrators and Project Managers review, set requirements and approve hiring anyway. */
export const canReview = (value: string | null | undefined) => ['owner', 'administrator', 'project manager'].includes(role(value));
export const ASK_APPROVER = 'Ask an Owner, Administrator or Project Manager to approve this';

export const MIN_REASON = 3;
/** Null when a rejection (or a hire-anyway decision) may be saved. */
export const reasonIssue = (reason: string, what = 'why it is rejected') => (reason.trim().length >= MIN_REASON ? null : `Say ${what}, in at least 3 characters.`);

export const COMPLIANCE_EXTENSIONS = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'heic'] as const;
export const COMPLIANCE_ACCEPT = COMPLIANCE_EXTENSIONS.map(ext => `.${ext}`).join(',');
export function checkComplianceFile(file: { name: string; size: number }): string | null {
  const ext = fileExtension(file.name);
  if (!(COMPLIANCE_EXTENSIONS as readonly string[]).includes(ext)) return `${ext ? `.${ext} files` : 'Files without a type'} can't be used. Use a PDF, JPG, PNG, WEBP or HEIC.`;
  if (file.size > MAX_FILE_BYTES) return `This file is ${formatBytes(file.size)}. The largest file you can upload is 250 MB.`;
  if (file.size <= 0) return 'This file is empty, so there is nothing to upload.';
  return null;
}
/** Reserve a slot, send the file straight to it, then confirm. A "file not uploaded" reply sends it once more. */
export async function uploadComplianceFile(api: Pick<ComplianceApi, 'startUpload' | 'completeUpload'>, apiUrl: string, documentId: ApiId, file: File, options: { onProgress?: (percent: number) => void; send?: SendFile } = {}): Promise<ApiComplianceDocument> {
  const problem = checkComplianceFile(file);
  if (problem) throw new ApiError(problem, 0);
  const send = options.send ?? sendToSlot;
  const slot = await api.startUpload(documentId, { filename: file.name, size_bytes: file.size });
  await send(slot, file, apiUrl, options.onProgress);
  try { return await api.completeUpload(documentId, slot.upload_id); }
  catch (error) {
    if (!isApiErrorCode(error, 409, 'file_not_uploaded')) throw error;
    await send(slot, file, apiUrl, options.onProgress);
    return api.completeUpload(documentId, slot.upload_id);
  }
}

/** The sentence for a failed request: detail.message when the server sends an object, never "[object Object]". */
export function complianceErrorMessage(error: unknown, fallback = 'That did not work. Please try again.'): string {
  if (!(error instanceof ApiError)) return error instanceof Error && error.message && !error.message.includes('[object') ? error.message : fallback;
  const detail = apiErrorDetail(error);
  if (detail?.message) return detail.message;
  if (typeof error.detail === 'string' && error.detail.trim()) return error.detail;
  if (error.status === 403) return "You don't have permission to do that.";
  return error.message && !error.message.includes('[object') ? error.message : fallback;
}

/** Expiry quick choices, counted in calendar months from today. */
export const EXPIRY_CHIPS = [{ label: '3 months', months: 3 }, { label: '6 months', months: 6 }, { label: '1 year', months: 12 }, { label: '2 years', months: 24 }] as const;
export function expiryChipDate(months: number, today: Date): string {
  const target = new Date(today.getFullYear(), today.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(today.getDate(), lastDay));
  return toIsoDay(target);
}

export type ComplianceForm = { docType: string; title: string; documentNumber: string; issuedAt: string; expiresAt: string; projectId: string };
export const emptyComplianceForm = (docType = ''): ComplianceForm => ({ docType, title: '', documentNumber: '', issuedAt: '', expiresAt: '', projectId: '' });
export const formFromDocument = (doc: ApiComplianceDocument): ComplianceForm => ({ docType: doc.doc_type, title: doc.title ?? '', documentNumber: doc.document_number ?? '', issuedAt: (doc.issued_at ?? '').slice(0, 10), expiresAt: (doc.expires_at ?? '').slice(0, 10), projectId: doc.project_id == null ? '' : String(doc.project_id) });
const idValue = (text: string): ApiId => (/^\d+$/.test(text) ? Number(text) : text);
/** A new document: only what was filled in; the project goes only with a per-project type such as a SWMS. */
export function createDocumentBody(form: ComplianceForm, perProject: boolean): ComplianceDocumentBody {
  return { doc_type: form.docType, ...(form.title.trim() ? { title: form.title.trim() } : {}), ...(form.documentNumber.trim() ? { document_number: form.documentNumber.trim() } : {}), ...(form.issuedAt ? { issued_at: form.issuedAt } : {}), ...(form.expiresAt ? { expires_at: form.expiresAt } : {}), ...(perProject && form.projectId ? { project_id: idValue(form.projectId) } : {}) };
}
/** An edit sends only what changed; a cleared value is sent as null. */
export function updateDocumentBody(before: ApiComplianceDocument, form: ComplianceForm): ComplianceDocumentBody {
  const was = formFromDocument(before); const body: ComplianceDocumentBody = {};
  if (form.title.trim() !== was.title.trim()) body.title = form.title.trim() || null;
  if (form.documentNumber.trim() !== was.documentNumber.trim()) body.document_number = form.documentNumber.trim() || null;
  if (form.issuedAt !== was.issuedAt) body.issued_at = form.issuedAt || null;
  if (form.expiresAt !== was.expiresAt) body.expires_at = form.expiresAt || null;
  return body;
}

/** What a 409 compliance_blocked reply says is stopping a trade company from being hired. */
export type Blocked = { message: string; missing: string[]; items: ApiComplianceItem[] };
export function blockedFromError(error: unknown): Blocked | null {
  if (!isApiErrorCode(error, 409, 'compliance_blocked')) return null;
  const detail = apiErrorRecord(error) ?? {};
  const missing = Array.isArray(detail['missing']) ? detail['missing'].filter((item): item is string => typeof item === 'string') : [];
  const items = Array.isArray(detail['items']) ? detail['items'].filter((item): item is ApiComplianceItem => Boolean(item) && typeof item === 'object' && typeof (item as { doc_type?: unknown }).doc_type === 'string') : [];
  const message = typeof detail['message'] === 'string' && detail['message'].trim() ? detail['message'] : "This company's compliance documents are not in order.";
  return { message, missing, items };
}
/** One line per problem: items that are not fine, plus any missing type the items did not mention. */
export function blockedLines(blocked: Blocked, types: readonly ApiComplianceType[] = []): { docType: string; label: string; chip: Chip }[] {
  const bad = blocked.items.filter(item => item.state !== 'ok' && item.state !== 'expiring_soon');
  const seen = new Set(bad.map(item => item.doc_type));
  return [...bad.map(item => ({ docType: item.doc_type, label: typeLabel(types, item.doc_type, item.label), chip: stateChip(item.state, item.days_left) })),
    ...blocked.missing.filter(docType => !seen.has(docType)).map(docType => ({ docType, label: typeLabel(types, docType), chip: stateChip('missing') }))];
}
/** Records the decision to hire anyway, then tries the blocked save again. */
export async function approveHiringAnyway<T>(api: Pick<ComplianceApi, 'override'>, projectId: ApiId, orgId: ApiId, reason: string, retry: () => Promise<T>): Promise<T> {
  const problem = reasonIssue(reason, 'why you are hiring anyway');
  if (problem) throw new ApiError(problem, 0);
  await api.override(projectId, orgId, reason.trim());
  return retry();
}
export const overrideBy = (override: ApiOverride) => { const by = override.approved_by; return typeof by === 'string' ? by : by && typeof by === 'object' ? String((by as Record<string, unknown>)['name'] ?? (by as Record<string, unknown>)['email'] ?? '') : ''; };
export const requiredTypes = (requirements: readonly ApiRequirement[]) => requirements.filter(item => item.required).map(item => item.doc_type);

/* ------------------------------------------------ Sample mode ------------------------------------------------ */
export const SAMPLE_PROJECT_ID = 'sample-project';
type SampleStore = { documents: ApiComplianceDocument[]; trades: ApiTradeCompliance[]; requirements: ApiRequirement[]; overrides: Record<string, ApiOverride[]>; names: Record<string, string>; next: number };
function sampleStore(): SampleStore {
  const doc = (id: number, owner: number, name: string, docType: string, patch: Partial<ApiComplianceDocument>): ApiComplianceDocument => ({ document_id: id, owner_org_id: owner, owner_name: name, doc_type: docType, label: typeLabel([], docType), title: null, document_number: null, issued_at: null, expires_at: null, project_id: null, file_status: 'ready', filename: `${docType}.pdf`, size_bytes: 482_000, uploaded_at: '2026-10-01T02:00:00Z', expiry: 'valid', days_left: 200, flag_days_left: 0, reviews: [], review_status: 'pending', ...patch });
  const approved: ComplianceReview[] = [{ reviewing_org_id: 1, status: 'approved', reason: null, reviewed_at: '2026-09-20T01:00:00Z' }];
  return {
    next: 100, overrides: { '22': [{ missing: ['workers_comp'], reason: 'Certificate of currency is being reissued; broker confirmed cover by phone.', approved_by: 'James Hartley', created_at: '2026-10-09T03:10:00Z' }] }, names: {},
    requirements: COMPLIANCE_TYPES.map(type => ({ doc_type: type.doc_type, label: type.label, required: ['public_liability', 'workers_comp', 'trade_licence', 'white_card'].includes(type.doc_type) })),
    documents: [
      doc(1, 21, 'Apex Electrical', 'public_liability', { document_number: 'PL-448120', expires_at: '2027-06-30', days_left: 259, reviews: approved, review_status: 'approved' }),
      doc(2, 21, 'Apex Electrical', 'white_card', { document_number: 'WC-0098213', expiry: 'no_expiry', days_left: null, reviews: approved, review_status: 'approved' }),
      doc(3, 21, 'Apex Electrical', 'trade_licence', { document_number: 'REC-31877', expires_at: '2026-11-02', expiry: 'expiring_soon', days_left: 19, reviews: approved, review_status: 'approved' }),
      doc(4, 21, 'Apex Electrical', 'workers_comp', { document_number: 'WCP-77120', expires_at: '2027-03-31', days_left: 168 }),
      doc(5, 22, 'Coastal Plumbing', 'public_liability', { document_number: 'PL-201877', expires_at: '2026-10-08', expiry: 'expired', days_left: 0, flag_days_left: 1, reviews: approved, review_status: 'approved' }),
      doc(6, 22, 'Coastal Plumbing', 'white_card', { expiry: 'no_expiry', days_left: null }),
      doc(7, 23, 'Ridgeline Roofing', 'high_risk_ticket', { document_number: 'HRW-55102', expires_at: '2026-11-10', expiry: 'expiring_soon', days_left: 27, reviews: [{ reviewing_org_id: 1, status: 'rejected', reason: 'Photo is too blurry to read the ticket number.', reviewed_at: '2026-10-10T04:00:00Z' }], review_status: 'rejected' }),
    ],
    trades: [
      { organisation_id: 21, name: 'Apex Electrical', compliant: false, overridden: false, missing: [], items: [{ doc_type: 'public_liability', state: 'ok', document_id: 1, expires_at: '2027-06-30', days_left: 259 }, { doc_type: 'workers_comp', state: 'pending_review', document_id: 4, expires_at: '2027-03-31', days_left: 168 }, { doc_type: 'trade_licence', state: 'expiring_soon', document_id: 3, expires_at: '2026-11-02', days_left: 19 }, { doc_type: 'white_card', state: 'ok', document_id: 2 }] },
      { organisation_id: 22, name: 'Coastal Plumbing', compliant: false, overridden: true, missing: ['workers_comp', 'trade_licence'], items: [{ doc_type: 'public_liability', state: 'expired', document_id: 5, expires_at: '2026-10-08', days_left: 0 }, { doc_type: 'workers_comp', state: 'missing' }, { doc_type: 'trade_licence', state: 'missing' }, { doc_type: 'white_card', state: 'pending_review', document_id: 6 }] },
      { organisation_id: 24, name: 'Summit Carpentry', compliant: true, overridden: false, missing: [], items: ['public_liability', 'workers_comp', 'trade_licence', 'white_card'].map(docType => ({ doc_type: docType, state: 'ok' })) },
    ],
  };
}
let store: SampleStore | null = null;
const SAMPLE_ONLY = 'This is a sample document, so there is no file to open.';
/** Sample mode: the same calls answered from illustrative records kept in this browser tab. Nothing is sent anywhere. */
export function sampleComplianceApi(): ComplianceApi {
  const s = (store ??= sampleStore());
  const find = (id: ApiId) => { const found = s.documents.find(item => String(item.document_id) === String(id)); if (!found) throw new ApiError('That document is no longer here.', 404); return found; };
  const mine = (item: ApiComplianceDocument) => String(item.owner_org_id) === '21';
  const sync = (doc: ApiComplianceDocument, state: string) => { for (const trade of s.trades) for (const item of trade.items ?? []) if (String(item.document_id) === String(doc.document_id)) item.state = state; for (const trade of s.trades) trade.compliant = (trade.items ?? []).every(item => item.state === 'ok' || item.state === 'expiring_soon'); };
  return {
    types: async () => [...COMPLIANCE_TYPES],
    documents: async docType => s.documents.filter(item => mine(item) && (!docType || item.doc_type === docType)).map(item => ({ ...item })),
    document: async id => ({ ...find(id) }),
    createDocument: async body => { const made: ApiComplianceDocument = { document_id: ++s.next, owner_org_id: 21, owner_name: 'Apex Electrical', doc_type: body.doc_type ?? 'other', label: typeLabel([], body.doc_type ?? 'other'), title: body.title ?? null, document_number: body.document_number ?? null, issued_at: body.issued_at ?? null, expires_at: body.expires_at ?? null, project_id: body.project_id ?? null, file_status: 'pending', expiry: body.expires_at ? 'valid' : 'no_expiry', days_left: null, flag_days_left: 0, reviews: [], review_status: 'pending' }; s.documents.push(made); return { ...made }; },
    updateDocument: async (id, body) => { const doc = find(id); Object.assign(doc, body, { reviews: [], review_status: 'pending' }); return { ...doc }; },
    removeDocument: async id => { s.documents = s.documents.filter(item => String(item.document_id) !== String(id)); return null; },
    startUpload: async (id, body) => { s.names[String(id)] = body.filename; const doc = find(id); doc.size_bytes = body.size_bytes; return { upload_id: 1, method: 'POST', url: '', fields: {}, file_field: 'file', max_bytes: MAX_FILE_BYTES, expires_at: '' } satisfies UploadSlot; },
    completeUpload: async id => { const doc = find(id); Object.assign(doc, { file_status: 'ready', filename: s.names[String(id)] ?? 'document.pdf', reviews: [], review_status: 'pending' }); return { ...doc }; },
    download: async () => { throw new ApiError(SAMPLE_ONLY, 0); },
    reviewQueue: async () => s.documents.filter(item => item.review_status === 'pending' && item.file_status === 'ready').map(item => ({ ...item })),
    review: async (id, body) => { const doc = find(id); doc.review_status = body.decision; doc.reviews = [{ reviewing_org_id: 1, status: body.decision, reason: body.reason ?? null, reviewed_at: null }]; sync(doc, body.decision === 'rejected' ? 'rejected' : doc.expiry === 'expired' ? 'expired' : doc.expiry === 'expiring_soon' ? 'expiring_soon' : 'ok'); return null; },
    expiring: async () => s.documents.filter(item => item.expiry === 'expired' || item.expiry === 'expiring_soon').sort((a, b) => (a.expires_at ?? '').localeCompare(b.expires_at ?? '')).map(item => ({ ...item })),
    requirements: async projectId => ({ project_id: projectId, customised: false, requirements: s.requirements.map(item => ({ ...item })) }),
    saveRequirements: async (projectId, requirements) => { const on = new Set(requirements.filter(item => item.required).map(item => item.doc_type)); s.requirements = s.requirements.map(item => ({ ...item, required: on.has(item.doc_type) })); return { project_id: projectId, customised: true, requirements: s.requirements.map(item => ({ ...item })) }; },
    projectCompliance: async projectId => ({ project_id: projectId, trades: s.trades.map(trade => ({ ...trade, items: (trade.items ?? []).map(item => ({ ...item })) })) }) satisfies ApiProjectCompliance,
    override: async (_projectId, orgId, reason) => { const trade = s.trades.find(item => String(item.organisation_id) === String(orgId)); (s.overrides[String(orgId)] ??= []).unshift({ missing: trade?.missing ?? [], reason, approved_by: 'You', created_at: null }); if (trade) trade.overridden = true; return null; },
    overrides: async (_projectId, orgId) => [...(s.overrides[String(orgId)] ?? [])],
  };
}
/** Sample uploads go nowhere. */
export const sampleSend: SendFile = async (_slot, _file, _apiUrl, onProgress) => { onProgress?.(100); };
