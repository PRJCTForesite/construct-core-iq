import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApiError, createApiClient } from '@/lib/api/apiClient';
import { createDefectsApi, defectListPath, type ApiDefect, type UploadSlot } from '@/lib/api/foresiteApi';
import { DefectActions, DefectRow, HistoryTimeline, MarkFixedActions, SignOffPanel, SummaryBoxes } from '@/components/platform/DefectParts';
import { buildUploadForm, MAX_FILE_BYTES } from './documentFiles';
import { checkPhoto, companiesFromApi, createBody, defectErrorMessage, defectViewer, emptyDefectForm, historyLine, markFixedBlocked, matchesSummary, mostOverdueFirst, overdueFirst, portalDefect, sendBackIssue, signOff, tradeCompanies, updateBody, uploadDefectPhoto } from './defects';

const API = 'https://api.example.com';
const defect = (patch: Partial<ApiDefect> = {}): ApiDefect => ({ defect_id: 7, project_id: 3, title: 'Cracked tile in ensuite', description: null, area: 'Level 2', specific_location: 'Ensuite', defect_type: null, priority: 'high', status: 'open', assigned_org_id: 12, target_completion: null, due_date: '2026-12-10', days_overdue: 0, photo_count: 2, actions: [], ...patch });
const noop = () => {};
const handlers = { onEdit: noop, onDelete: noop, onMarkFixed: noop, onApprove: noop, onSendBack: noop };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const slot: UploadSlot = { upload_id: 91, method: 'POST', url: '/defects/uploads/91/file', fields: { key: 'org/2/defect/7/a.jpg', policy: 'abc' }, file_field: 'photo', max_bytes: MAX_FILE_BYTES, expires_at: '2026-12-23T08:00:00Z' };
const photo = (name = 'fix.jpg', size = 10) => new File([new Uint8Array(size)], name);

describe('summary boxes', () => {
  it('render the numbers the server sent, not a browser count', () => {
    const html = renderToStaticMarkup(<SummaryBoxes summary={{ overdue_7_days: 9, overdue_14_days: 4, critical: 3, awaiting_signoff: 6, open_total: 21 }} active="critical" onPick={noop} />);
    for (const [label, count] of [['Overdue 7+ days', 9], ['Overdue 14+ days', 4], ['Critical', 3], ['Awaiting sign-off', 6]] as const) expect(html).toMatch(new RegExp(`${label.replace('+', '\\+')}</span><span[^>]*>${count}<`));
    expect(html).toMatch(/aria-pressed="true"[^>]*data-summary="critical"/);
  });
  it('shows a dash, never zero, when the summary is not available', () => {
    expect(renderToStaticMarkup(<SummaryBoxes summary={null} active={null} onPick={noop} />)).not.toMatch(/>0</);
  });
  it('filters the list the way the boxes are counted: 14+ days is part of 7+ days', () => {
    const late = defect({ days_overdue: 15 });
    expect(matchesSummary(late, 'overdue_7_days')).toBe(true);
    expect(matchesSummary(late, 'overdue_14_days')).toBe(true);
    expect(matchesSummary(defect({ days_overdue: 8 }), 'overdue_14_days')).toBe(false);
    expect(matchesSummary(defect({ priority: 'critical' }), 'critical')).toBe(true);
    expect(matchesSummary(defect({ priority: 'critical', status: 'closed' }), 'critical')).toBe(false);
    expect(matchesSummary(defect({ status: 'fixed' }), 'awaiting_signoff')).toBe(true);
  });
});

describe('defect row and widget order', () => {
  it('shows a red overdue tag only when days_overdue is above zero', () => {
    expect(renderToStaticMarkup(<ul><DefectRow defect={defect({ days_overdue: 5 })} company="Apex Tiling" onOpen={noop} /></ul>)).toContain('5 days overdue');
    const onTime = renderToStaticMarkup(<ul><DefectRow defect={defect()} company="Apex Tiling" onOpen={noop} /></ul>);
    expect(onTime).not.toContain('overdue');
    expect(onTime).toContain('Apex Tiling');
    expect(onTime).toContain('Due 10 Dec 2026');
    expect(onTime).toContain('High');
  });
  it('lists open and in-progress defects, oldest due date first', () => {
    const list = [defect({ defect_id: 1, due_date: '2026-12-20' }), defect({ defect_id: 2, due_date: '2026-11-01', status: 'in_progress' }), defect({ defect_id: 3, due_date: '2026-10-01', status: 'fixed' }), defect({ defect_id: 4, due_date: null }), defect({ defect_id: 5, due_date: '2026-09-01', status: 'closed' })];
    expect(mostOverdueFirst(list).map(item => item.defect_id)).toEqual([2, 1, 4]);
  });
});

describe('actions decide the buttons', () => {
  const buttons = (html: string) => ['Mark as fixed', 'Approve fix', 'Send back', 'Edit', 'Delete'].filter(label => html.includes(`>${label}<`));
  it('shows only the buttons named in actions', () => {
    expect(buttons(renderToStaticMarkup(<DefectActions defect={defect({ actions: ['mark_fixed'] })} {...handlers} />))).toEqual(['Mark as fixed']);
    expect(buttons(renderToStaticMarkup(<DefectActions defect={defect({ status: 'fixed', actions: ['approve', 'send_back'] })} {...handlers} />))).toEqual(['Approve fix', 'Send back']);
    expect(buttons(renderToStaticMarkup(<DefectActions defect={defect({ actions: ['edit', 'delete'] })} {...handlers} />))).toEqual(['Edit', 'Delete']);
  });
  it('shows nothing when actions is empty or missing, and nothing on a closed defect', () => {
    expect(renderToStaticMarkup(<DefectActions defect={defect({ actions: [] })} {...handlers} />)).toBe('');
    expect(renderToStaticMarkup(<DefectActions defect={defect({ actions: null })} {...handlers} />)).toBe('');
    expect(renderToStaticMarkup(<DefectActions defect={defect({ status: 'closed', actions: ['edit', 'approve'] })} {...handlers} />)).toBe('');
  });
});

describe('mark as fixed', () => {
  const save = (html: string) => (html.match(/<button[^>]*>/g) ?? []).find(tag => tag.includes('type="submit"')) ?? '';
  it('keeps Save disabled until there is a description and a photo', () => {
    expect(save(renderToStaticMarkup(<MarkFixedActions description="" photoCount={0} busy={false} onCancel={noop} />))).toContain('disabled=""');
    expect(save(renderToStaticMarkup(<MarkFixedActions description="Re-grouted" photoCount={0} busy={false} onCancel={noop} />))).toContain('disabled=""');
    expect(save(renderToStaticMarkup(<MarkFixedActions description="   " photoCount={1} busy={false} onCancel={noop} />))).toContain('disabled=""');
    const ready = save(renderToStaticMarkup(<MarkFixedActions description="Re-grouted" photoCount={1} busy={false} onCancel={noop} />));
    expect(ready).not.toBe('');
    expect(ready).not.toContain('disabled=""');
  });
  it('says what is missing', () => {
    expect(markFixedBlocked('', 0)).toBe('Add a description and a photo of the fix.');
    expect(markFixedBlocked('Done', 0)).toBe('Add a photo of the fix.');
    expect(markFixedBlocked('', 2)).toBe('Describe what was fixed.');
    expect(markFixedBlocked('Done', 1)).toBeNull();
  });
  it('needs a send-back reason of at least 3 characters', () => {
    expect(sendBackIssue(' no ')).not.toBeNull();
    expect(sendBackIssue('Gap')).toBeNull();
  });
});

describe('photo upload', () => {
  it('builds the form with every slot field first and the photo last under the slot file field', () => {
    const form = buildUploadForm(slot, photo(), 'fix.jpg');
    expect([...form.keys()]).toEqual(['key', 'policy', 'photo']);
    expect((form.get('photo') as File).name).toBe('fix.jpg');
  });
  it('reserves a slot, sends the photo, then confirms, with the kind in the first call', async () => {
    const calls: string[] = [];
    const api = { startPhotoUpload: async (id: unknown, body: unknown) => { calls.push(`start ${String(id)} ${JSON.stringify(body)}`); return slot; }, completePhotoUpload: async (id: unknown, uploadId: unknown) => { calls.push(`complete ${String(id)} ${String(uploadId)}`); return {}; } };
    await uploadDefectPhoto(api, API, 7, photo('fix.jpg', 10), 'fix', { send: async (sentSlot, file, apiUrl) => { calls.push(`send ${sentSlot.url} ${file.name} ${apiUrl}`); } });
    expect(calls).toEqual(['start 7 {"filename":"fix.jpg","size_bytes":10,"kind":"fix"}', `send /defects/uploads/91/file fix.jpg ${API}`, 'complete 7 91']);
  });
  it('accepts photo types only, up to 250 MB', async () => {
    for (const name of ['a.jpg', 'b.JPEG', 'c.png', 'd.webp', 'e.HEIC', 'f.heif']) expect(checkPhoto({ name, size: 100 })).toBeNull();
    expect(checkPhoto({ name: 'plan.pdf', size: 100 })).toContain("can't be added as a photo");
    expect(checkPhoto({ name: 'a.jpg', size: MAX_FILE_BYTES + 1 })).toContain('250 MB');
    await expect(uploadDefectPhoto({ startPhotoUpload: async () => slot, completePhotoUpload: async () => ({}) }, API, 7, photo('plan.pdf'), 'report')).rejects.toThrow("can't be added as a photo");
  });
  it('uses the defect photo addresses', async () => {
    const seen: string[] = [];
    const client = createApiClient({ baseUrl: API, fetch: async (input, init) => { seen.push(`${init?.method} ${String(input)}`); return reply(200, String(input).endsWith('/photos') ? [] : slot); } });
    const api = createDefectsApi(client);
    await api.photos(7); await api.startPhotoUpload(7, { filename: 'a.jpg', size_bytes: 1, kind: 'report' }); await api.completePhotoUpload(7, 91);
    expect(seen).toEqual([`GET ${API}/defects/7/photos`, `POST ${API}/defects/7/photos/uploads`, `POST ${API}/defects/7/photos/uploads/91/complete`]);
    expect(defectListPath({ projectId: 3, status: 'open', assignedToMe: true })).toBe('/defects?project_id=3&status=open&assigned_to_me=true');
    expect(defectListPath()).toBe('/defects');
  });
});

describe('error replies', () => {
  it('shows detail.message from an object and never "[object Object]"', async () => {
    const client = createApiClient({ baseUrl: API, fetch: async () => reply(409, { detail: { code: 'fix_photo_required', message: 'Add a photo of the fix before marking this as fixed.' } }) });
    const error = await createDefectsApi(client).markFixed(7, 'Done').catch((cause: unknown) => cause);
    expect(defectErrorMessage(error)).toBe('Add a photo of the fix before marking this as fixed.');
    expect(defectErrorMessage(new ApiError('[object Object]', 400, { code: 'fix_description_required' }))).not.toContain('[object');
    expect(defectErrorMessage(new ApiError('[object Object]', 400, { code: 'fix_description_required', message: 'Describe the fix.' }))).toBe('Describe the fix.');
  });
  it('shows a plain string detail as it is', async () => {
    const client = createApiClient({ baseUrl: API, fetch: async () => reply(400, { detail: 'That company is not on this project.' }) });
    const error = await createDefectsApi(client).create({ project_id: 3, title: 'x' }).catch((cause: unknown) => cause);
    expect(defectErrorMessage(error)).toBe('That company is not on this project.');
  });
});

describe('sign-off and history', () => {
  it('asks for the client only when client approval is required', () => {
    expect(signOff({ builder_approved_at: null, client_approved_at: null, client_approval_required: false }).waiting).toBe('Waiting for the builder to approve.');
    expect(signOff({ builder_approved_at: '2026-12-20T01:00:00Z', client_approved_at: null, client_approval_required: true }).waiting).toBe('Waiting for the client to approve.');
    const both = renderToStaticMarkup(<SignOffPanel defect={defect({ status: 'fixed', client_approval_required: true })} />);
    expect(both).toContain('Builder approved'); expect(both).toContain('Client approved');
    expect(renderToStaticMarkup(<SignOffPanel defect={defect({ status: 'fixed', client_approval_required: false })} />)).not.toContain('Client approved');
    expect(renderToStaticMarkup(<SignOffPanel defect={defect({ status: 'open' })} />)).toBe('');
  });
  it('writes each event in plain English, with the reason or the fix description', () => {
    expect(historyLine({ kind: 'sent_back', note: 'Still patchy', user_id: 5 }, () => 'Sam Owner')).toEqual({ title: 'Sent back by Sam Owner', note: 'Reason: Still patchy' });
    expect(historyLine({ kind: 'marked_fixed', note: 'Re-grouted', user_id: null })).toEqual({ title: 'Marked as fixed', note: 'Re-grouted' });
    const html = renderToStaticMarkup(<HistoryTimeline events={[{ event_id: 1, kind: 'reported', user_id: 5, note: null, created_at: '2026-12-01T02:00:00Z' }, { event_id: 2, kind: 'approved_client', user_id: null, note: null, created_at: null }]} />);
    expect(html).toContain('Reported'); expect(html).toContain('Fix approved by the client');
  });
});

describe('who may report and assign', () => {
  it('reads the role and the companies on a project', () => {
    expect(defectViewer('Trade')).toBe('trade'); expect(defectViewer('Client')).toBe('client'); expect(defectViewer('Project Manager')).toBe('staff');
    const companies = companiesFromApi([{ project_organisation_id: 1, project_id: 3, organisation_id: 12, organisation_name: 'Apex Tiling', relationship: 'subcontractor' }, { project_organisation_id: 2, project_id: 3, organisation_id: 15, organisation_name: 'The Nguyens', relationship: 'client' }]);
    expect(tradeCompanies(companies)).toEqual([{ id: '12', name: 'Apex Tiling', kind: 'trade' }]);
  });
  it('leaves the company off for a client and sends only changed fields on edit', () => {
    const form = { ...emptyDefectForm('3'), title: ' Cracked tile ', assignedOrgId: '12', targetCompletion: '2026-12-30' };
    expect(createBody(form, true)).toEqual({ project_id: 3, title: 'Cracked tile', priority: 'medium', assigned_org_id: 12, target_completion: '2026-12-30' });
    expect(createBody(form, false)).not.toHaveProperty('assigned_org_id');
    const before = defect({ target_completion: '2026-12-10' });
    expect(updateBody(before, { ...emptyDefectForm('3'), title: before.title, area: 'Level 2', specificLocation: 'Ensuite', priority: 'critical', assignedOrgId: '12', targetCompletion: '', status: 'in_progress' }, true)).toEqual({ priority: 'critical', target_completion: null, status: 'in_progress' });
  });
});

describe('defects in My Workspace and the portals', () => {
  it('lists the most overdue defect first, then the nearest due date', () => {
    const list = [defect({ defect_id: 1, days_overdue: 0, due_date: '2027-01-20' }), defect({ defect_id: 2, days_overdue: 3 }), defect({ defect_id: 3, days_overdue: 16 }), defect({ defect_id: 4, days_overdue: 0, due_date: '2027-01-05' })];
    expect(overdueFirst(list).map(item => item.defect_id)).toEqual([3, 2, 4, 1]);
  });
  it('never offers Delete inside a portal, and keeps the other buttons the server listed', () => {
    const inPortal = portalDefect(defect({ status: 'fixed', actions: ['approve', 'send_back', 'delete'] }));
    const html = renderToStaticMarkup(<DefectActions defect={inPortal} {...handlers} />);
    expect(html).toContain('Approve fix'); expect(html).toContain('Send back'); expect(html).not.toContain('Delete');
  });
});
