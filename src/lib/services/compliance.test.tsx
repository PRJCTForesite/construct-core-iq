import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApiError, createApiClient } from '@/lib/api/apiClient';
import { createComplianceApi, type ApiComplianceDocument, type ApiMyRequirements, type UploadSlot } from '@/lib/api/foresiteApi';
import { BlockedDetails, DocumentStatusChip, OverrideActions, RejectActions, StateChip } from '@/components/platform/ComplianceParts';
import { buildUploadForm, MAX_FILE_BYTES } from './documentFiles';
import { approveHiringAnyway, ASK_APPROVER, blockedFromError, blockedLines, canManageDocuments, canReview, checkComplianceFile, COMPLIANCE_TYPES, companyChip, complianceErrorMessage, createDocumentBody, documentStatus, emptyComplianceForm, expiredFlag, expiryChipDate, myDocumentTypes, reasonIssue, reviewingBuilderName, sampleComplianceApi, stateChip, updateDocumentBody, uploadComplianceFile } from './compliance';

const API = 'https://api.example.com';
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const doc = (patch: Partial<ApiComplianceDocument> = {}): ApiComplianceDocument => ({ document_id: 5, owner_org_id: 9, doc_type: 'public_liability', label: 'Public liability insurance', file_status: 'ready', expiry: 'valid', days_left: 120, flag_days_left: 0, reviews: [{ reviewing_org_id: 1, status: 'approved' }], review_status: 'approved', ...patch });
const slot: UploadSlot = { upload_id: 44, method: 'POST', url: '/compliance/uploads/44/file', fields: { key: 'org/9/compliance/5/a.pdf', policy: 'abc' }, file_field: 'document', max_bytes: MAX_FILE_BYTES, expires_at: '2026-12-24T08:00:00Z' };
const file = (name = 'policy.pdf', size = 10) => new File([new Uint8Array(size)], name);
const blockedError = () => new ApiError('blocked', 409, { code: 'compliance_blocked', message: 'Coastal Plumbing cannot be hired until its documents are in order.', missing: ['workers_comp', 'white_card'], items: [{ doc_type: 'public_liability', label: 'Public liability insurance', state: 'expired' }, { doc_type: 'workers_comp', label: 'Workers compensation', state: 'missing' }, { doc_type: 'trade_licence', label: 'Trade licence', state: 'ok' }] });
const noop = () => {};

describe('live builder requirements', () => {
  const white = { doc_type: 'white_card', label: 'White card' };
  const swms = { doc_type: 'swms', label: 'SWMS' };
  const requirements: ApiMyRequirements = { required_anywhere: [white, swms], builders: [
    { builder_org_id: 7, builder_name: 'Builder Co', projects: [{ project_id: 1, project_name: 'One', required: [white, swms] }, { project_id: 2, project_name: 'Two', required: [white] }] },
    { builder_org_id: 8, builder_name: 'Second Builder', projects: [{ project_id: 3, project_name: 'Three', required: [white] }] },
  ] };
  it('shows a review name with the old fallback when missing', () => {
    expect(reviewingBuilderName({ reviewing_org_id: 7, reviewing_org_name: 'Builder Co', status: 'approved' })).toBe('Builder Co');
    expect(reviewingBuilderName({ reviewing_org_id: 7, status: 'approved' })).toBe('Builder 7');
    expect(reviewingBuilderName({ reviewing_org_id: 7, reviewing_org_name: ' ', status: 'approved' })).toBe('Builder 7');
    expect(reviewingBuilderName({ status: 'approved' })).toBe('Builder');
  });
  it('fetches the new requirements reply unchanged', async () => {
    const calls: string[] = [];
    const api = createComplianceApi(createApiClient({ baseUrl: API, fetch: async input => { calls.push(String(input)); return reply(200, requirements); } }));
    expect(await api.myRequirements()).toEqual(requirements);
    expect(calls).toEqual([`${API}/compliance/my-requirements`]);
  });
  it('leads with required types and lists only the builders requiring each, once per builder', () => {
    const grouped = myDocumentTypes(COMPLIANCE_TYPES, requirements);
    expect(grouped.required.map(item => [item.type.doc_type, item.builders])).toEqual([['white_card', ['Builder Co', 'Second Builder']], ['swms', ['Builder Co']]]);
    expect(grouped.ordered.slice(0, 2).map(type => type.doc_type)).toEqual(['white_card', 'swms']);
    expect(grouped.ordered.find(type => type.doc_type === 'swms')?.per_project).toBe(true);
    expect(grouped.other.map(type => type.doc_type)).not.toContain('white_card');
    expect(grouped.other.map(type => type.doc_type)).not.toContain('swms');
  });
  it('retains all existing types for empty requirements and sample mode', () => {
    for (const value of [null, { builders: [], required_anywhere: [] }]) {
      const grouped = myDocumentTypes(COMPLIANCE_TYPES, value);
      expect(grouped.required).toEqual([]);
      expect(grouped.ordered).toEqual(COMPLIANCE_TYPES);
    }
  });
});

describe('status colours per state', () => {
  it('gives each project state its colour: green, amber, grey, red', () => {
    expect(stateChip('ok')).toEqual({ label: 'Valid', tone: 'good' });
    expect(stateChip('expiring_soon', 12)).toEqual({ label: 'Expires in 12 days', tone: 'warn' });
    expect(stateChip('pending_review')).toEqual({ label: 'Waiting for review', tone: 'muted' });
    expect(stateChip('expired')).toEqual({ label: 'Expired', tone: 'bad' });
    expect(stateChip('rejected')).toEqual({ label: 'Rejected', tone: 'bad' });
    expect(stateChip('missing')).toEqual({ label: 'Missing', tone: 'bad' });
  });
  it('renders the chip with that colour', () => {
    expect(renderToStaticMarkup(<StateChip state="expiring_soon" daysLeft={1} />)).toMatch(/data-tone="warn"[^>]*>Expires in 1 day</);
    expect(renderToStaticMarkup(<StateChip state="missing" />)).toMatch(/data-tone="bad"[^>]*>Missing</);
  });
  it("words a trade's own document: valid, expiring, expired, waiting and rejected with the reason", () => {
    expect(documentStatus(doc(), 'owner')).toEqual({ label: 'Valid', tone: 'good' });
    expect(documentStatus(doc({ expiry: 'expiring_soon', days_left: 9 }), 'owner')).toEqual({ label: 'Expires in 9 days', tone: 'warn' });
    expect(documentStatus(doc({ expiry: 'expired' }), 'owner')).toEqual({ label: 'Expired', tone: 'bad' });
    expect(documentStatus(doc({ reviews: [] }), 'owner')).toEqual({ label: 'Waiting for review', tone: 'muted' });
    expect(documentStatus(doc({ reviews: [{ reviewing_org_id: 1, status: 'rejected', reason: 'Photo is blurry' }] }), 'owner')).toEqual({ label: 'Rejected: Photo is blurry', tone: 'bad' });
    expect(renderToStaticMarkup(<DocumentStatusChip doc={doc({ reviews: [] })} view="owner" />)).toMatch(/data-tone="muted"[^>]*>Waiting for review</);
  });
  it("uses the builder's own review when a builder looks at a trade's document", () => {
    expect(documentStatus(doc({ review_status: 'pending' }), 'builder').label).toBe('Waiting for review');
    expect(documentStatus(doc({ review_status: 'approved', reviews: [] }), 'builder').label).toBe('Valid');
  });
  it('shows the expired flag only while builders are still being notified', () => {
    expect(expiredFlag({ expiry: 'expired', flag_days_left: 3 })).toBe('Expired: builders are notified for 7 days');
    expect(expiredFlag({ expiry: 'expired', flag_days_left: 0 })).toBeNull();
    expect(expiredFlag({ expiry: 'valid', flag_days_left: 3 })).toBeNull();
  });
  it('labels a company Compliant, Needs attention or Overridden', () => {
    expect(companyChip({ compliant: true, overridden: false }).label).toBe('Compliant');
    expect(companyChip({ compliant: false, overridden: false }).label).toBe('Needs attention');
    expect(companyChip({ compliant: false, overridden: true }).label).toBe('Overridden');
  });
});

describe('reviewing', () => {
  it('needs a reason of at least 3 characters to reject', () => {
    expect(reasonIssue('')).toBeTruthy();
    expect(reasonIssue(' no ')).toBeTruthy();
    expect(reasonIssue('Expired certificate')).toBeNull();
    const empty = renderToStaticMarkup(<RejectActions reason="  " busy={false} onCancel={noop} />);
    expect(empty).toMatch(/<button(?=[^>]*type="submit")(?=[^>]*disabled="")[^>]*>Reject document</);
    const filled = renderToStaticMarkup(<RejectActions reason="Expired certificate" busy={false} onCancel={noop} />);
    expect(filled).not.toMatch(/<button(?=[^>]*type="submit")(?=[^>]*disabled="")/);
  });
  it('sends the decision and reason to the review address', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const api = createComplianceApi(createApiClient({ baseUrl: API, fetch: async (input, init) => { calls.push({ url: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined }); return reply(200, {}); } }));
    await api.review(5, { decision: 'rejected', reason: 'Expired certificate' });
    expect(calls).toEqual([{ url: `${API}/compliance/documents/5/review`, body: { decision: 'rejected', reason: 'Expired certificate' } }]);
  });
  it('lets only the right roles manage documents and review', () => {
    expect(['Owner', 'Administrator', 'Project Manager', 'Supervisor'].every(canManageDocuments)).toBe(true);
    expect(canManageDocuments('Engineer')).toBe(false);
    expect(['Owner', 'Administrator', 'Project Manager'].every(canReview)).toBe(true);
    expect(canReview('Supervisor')).toBe(false);
  });
});

describe('uploading a document file', () => {
  it('builds the form with every slot field first and the file last', () => {
    const entries = [...buildUploadForm(slot, file(), 'policy.pdf').entries()];
    expect(entries.map(([key]) => key)).toEqual(['key', 'policy', 'document']);
    expect((entries[2]?.[1] as File).name).toBe('policy.pdf');
  });
  it('reserves a slot, sends the file, then confirms', async () => {
    const steps: string[] = [];
    const saved = await uploadComplianceFile({ startUpload: async (id, body) => { steps.push(`start ${id} ${body.filename} ${body.size_bytes}`); return slot; }, completeUpload: async (id, uploadId) => { steps.push(`complete ${id} ${uploadId}`); return doc(); } }, API, 5, file(), { send: async sent => { steps.push(`send ${sent.upload_id}`); } });
    expect(steps).toEqual(['start 5 policy.pdf 10', 'send 44', 'complete 5 44']);
    expect(saved.document_id).toBe(5);
  });
  it('accepts PDF and photos only, up to 250 MB', () => {
    expect(checkComplianceFile({ name: 'policy.pdf', size: 10 })).toBeNull();
    expect(checkComplianceFile({ name: 'card.HEIC', size: 10 })).toBeNull();
    expect(checkComplianceFile({ name: 'policy.docx', size: 10 })).toContain("can't be used");
    expect(checkComplianceFile({ name: 'policy.pdf', size: MAX_FILE_BYTES + 1 })).toContain('250 MB');
  });
});

describe('the hire gate', () => {
  it('reads what is missing from a compliance_blocked reply and lists it', () => {
    const blocked = blockedFromError(blockedError());
    expect(blocked?.missing).toEqual(['workers_comp', 'white_card']);
    expect(blockedLines(blocked!).map(line => `${line.label}: ${line.chip.label}`)).toEqual(['Public liability insurance: Expired', 'Workers compensation: Missing', 'White card: Missing']);
    const html = renderToStaticMarkup(<BlockedDetails blocked={blocked!} types={[]} mayApprove />);
    for (const text of ['Coastal Plumbing cannot be hired', 'Public liability insurance', 'Workers compensation', 'White card', 'Expired', 'Missing']) expect(html).toContain(text);
    expect(html).not.toContain('Trade licence');
    expect(html).not.toContain(ASK_APPROVER);
  });
  it('tells people who may not approve whom to ask', () => {
    expect(renderToStaticMarkup(<BlockedDetails blocked={blockedFromError(blockedError())!} types={[]} mayApprove={false} />)).toContain(ASK_APPROVER);
  });
  it('is not triggered by other replies', () => {
    expect(blockedFromError(new ApiError('x', 409, { code: 'guest_limit', message: 'Full' }))).toBeNull();
    expect(blockedFromError(new ApiError('x', 409, 'User already assigned'))).toBeNull();
  });
  it('records the override with its reason, then retries the save', async () => {
    const steps: string[] = [];
    const result = await approveHiringAnyway({ override: async (projectId, orgId, reason) => { steps.push(`override ${projectId} ${orgId} ${reason}`); return null; } }, 3, 12, '  Broker confirmed cover  ', async () => { steps.push('retry'); return 'saved'; });
    expect(steps).toEqual(['override 3 12 Broker confirmed cover', 'retry']);
    expect(result).toBe('saved');
  });
  it('does not override or retry without a reason', async () => {
    const steps: string[] = [];
    await expect(approveHiringAnyway({ override: async () => { steps.push('override'); return null; } }, 3, 12, 'no', async () => { steps.push('retry'); })).rejects.toThrow(/at least 3 characters/);
    expect(steps).toEqual([]);
    expect(renderToStaticMarkup(<OverrideActions reason="" busy={false} onCancel={noop} />)).toMatch(/<button(?=[^>]*type="submit")(?=[^>]*disabled="")[^>]*>Approve hiring anyway</);
  });
  it('posts the override to the project and company', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const api = createComplianceApi(createApiClient({ baseUrl: API, fetch: async (input, init) => { calls.push({ url: String(input), body: init?.body ? JSON.parse(String(init.body)) : undefined }); return reply(200, {}); } }));
    await api.override(3, 12, 'Broker confirmed cover');
    expect(calls).toEqual([{ url: `${API}/projects/3/compliance/12/override`, body: { reason: 'Broker confirmed cover' } }]);
  });
});

describe('error messages', () => {
  it('show detail.message from an object, never "[object Object]"', () => {
    const text = complianceErrorMessage(new ApiError('[object Object]', 403, { code: 'not_allowed', message: 'Only Owners, Administrators and Project Managers can review documents.' }));
    expect(text).toBe('Only Owners, Administrators and Project Managers can review documents.');
    expect(complianceErrorMessage(new ApiError('[object Object]', 500, { code: 'x' }))).not.toContain('[object');
  });
  it('show a plain string detail as it is', () => {
    expect(complianceErrorMessage(new ApiError('Insufficient permissions', 403, 'Insufficient permissions'))).toBe('Insufficient permissions');
  });
  it('come through the real client with the message intact', async () => {
    const api = createComplianceApi(createApiClient({ baseUrl: API, fetch: async () => reply(409, { detail: { code: 'compliance_blocked', message: 'Apex cannot be hired yet.', missing: ['swms'], items: [] } }) }));
    const error = await api.saveRequirements(3, []).catch((cause: unknown) => cause);
    expect(complianceErrorMessage(error)).toBe('Apex cannot be hired yet.');
    expect(blockedFromError(error)?.missing).toEqual(['swms']);
  });
});

describe('document details', () => {
  it('sends the project only for a per-project type and leaves out empty fields', () => {
    expect(createDocumentBody({ ...emptyComplianceForm('swms'), expiresAt: '2027-01-31', projectId: '3' }, true)).toEqual({ doc_type: 'swms', expires_at: '2027-01-31', project_id: 3 });
    expect(createDocumentBody({ ...emptyComplianceForm('white_card'), documentNumber: ' WC-1 ', projectId: '3' }, false)).toEqual({ doc_type: 'white_card', document_number: 'WC-1' });
  });
  it('sends only what changed on an edit, with a cleared date as null', () => {
    const before = doc({ document_number: 'PL-1', expires_at: '2027-06-30', issued_at: null, title: null });
    expect(updateDocumentBody(before, { docType: 'public_liability', title: '', documentNumber: 'PL-2', issuedAt: '', expiresAt: '', projectId: '' })).toEqual({ document_number: 'PL-2', expires_at: null });
  });
  it('counts expiry chips in calendar months and keeps to the end of a short month', () => {
    expect(expiryChipDate(12, new Date(2026, 9, 14))).toBe('2027-10-14');
    expect(expiryChipDate(3, new Date(2026, 10, 30))).toBe('2027-02-28');
  });
});

describe('sample mode', () => {
  it('answers the same calls from sample records and applies a review', async () => {
    const api = sampleComplianceApi();
    const queue = await api.reviewQueue();
    expect(queue.length).toBeGreaterThan(0);
    const first = queue[0]!;
    await api.review(first.document_id, { decision: 'approved' });
    expect((await api.reviewQueue()).some(item => item.document_id === first.document_id)).toBe(false);
    expect((await api.projectCompliance('sample-project')).trades?.length).toBeGreaterThan(0);
  });
});
