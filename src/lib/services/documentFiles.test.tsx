import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApiError, createApiClient } from '@/lib/api/apiClient';
import { createDocumentsApi, type UploadSlot } from '@/lib/api/foresiteApi';
import { LockedVersions, StorageSummary } from '@/components/platform/DocumentParts';
import { buildUploadForm, checkFile, formatBytes, MAX_FILE_BYTES, NO_UPLOAD_PERMISSION, slotUrl, storageAllowanceLine, uploadDocumentFile, uploadErrorMessage, upgradeFromError, versionLabel, versionLine } from './documentFiles';

const API = 'https://api.example.com';
const slot: UploadSlot = { upload_id: 44, method: 'POST', url: '/documents/uploads/44/file', fields: { key: 'org/2/doc/9/v3', policy: 'abc', 'x-amz-signature': 'sig' }, file_field: 'file', max_bytes: MAX_FILE_BYTES, expires_at: '2026-12-21T11:00:00Z' };
const version = { version_number: 3, revision_label: 'Rev B', note: null, original_filename: 'plans.pdf', content_type: 'application/pdf', size_bytes: 1258291, sha256: null, uploaded_by_user_id: 5, uploaded_at: '2026-12-03T02:00:00Z' };
const file = (name: string, size = 10) => new File([new Uint8Array(size)], name);
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('upload form', () => {
  it('puts every slot field first and the file last, under the slot file field', () => {
    const form = buildUploadForm({ ...slot, file_field: 'upload' }, file('plans.pdf'), 'plans.pdf');
    expect([...form.keys()]).toEqual(['key', 'policy', 'x-amz-signature', 'upload']);
    const sent = form.get('upload');
    expect(sent).toBeInstanceOf(File);
    expect((sent as File).name).toBe('plans.pdf');
    expect(form.get('key')).toBe('org/2/doc/9/v3');
  });
  it('treats a slot address starting with "/" as relative to the API address', () => {
    expect(slotUrl('/documents/uploads/44/file', `${API}/`)).toBe(`${API}/documents/uploads/44/file`);
    expect(slotUrl('https://bucket.s3.amazonaws.com/', API)).toBe('https://bucket.s3.amazonaws.com/');
  });
});

describe('file checks before upload', () => {
  it('accepts the allowed types in any letter case', () => {
    for (const name of ['a.pdf', 'b.DWG', 'c.ifc', 'photo.HEIC', 'sheet.xlsx', 'set.zip']) expect(checkFile({ name, size: 100 })).toBeNull();
  });
  it('refuses other types and files with no type', () => {
    expect(checkFile({ name: 'run.exe', size: 100 })).toContain(".exe files can't be uploaded");
    expect(checkFile({ name: 'README', size: 100 })).toContain("can't be uploaded");
  });
  it('allows exactly 250 MB and refuses one byte more', () => {
    expect(checkFile({ name: 'a.pdf', size: MAX_FILE_BYTES })).toBeNull();
    expect(checkFile({ name: 'a.pdf', size: MAX_FILE_BYTES + 1 })).toContain('250 MB');
  });
  it('never asks the server for a slot when the file fails the checks', async () => {
    let asked = false;
    const api = { startUpload: async () => { asked = true; return slot; }, completeUpload: async () => version };
    await expect(uploadDocumentFile(api, API, 9, file('run.exe'))).rejects.toThrow("can't be uploaded");
    expect(asked).toBe(false);
  });
});

describe('upload steps', () => {
  it('reserves a slot, sends the file without the API client, then completes', async () => {
    const calls: string[] = [];
    const headers: (string | null)[] = [];
    const client = createApiClient({ baseUrl: API, getAccessToken: () => 'token', getOrganisationId: () => '2', fetch: async (input, init) => {
      const url = String(input); calls.push(`${init?.method} ${url.replace(API, '')} ${typeof init?.body === 'string' ? init.body : ''}`.trim());
      headers.push(new Headers(init?.headers).get('X-Organisation-Id'));
      return url.endsWith('/complete') ? reply(200, version) : reply(200, slot);
    } });
    const sent: string[] = [];
    const made = await uploadDocumentFile(createDocumentsApi(client), API, 9, file('plans.pdf', 20), { revisionLabel: ' Rev B ', send: async (to, what) => { sent.push(`${to.url} ${what.name}`); } });
    expect(made.version_number).toBe(3);
    expect(calls).toEqual(['POST /documents/9/versions/uploads {"filename":"plans.pdf","size_bytes":20,"revision_label":"Rev B"}', 'POST /documents/9/versions/uploads/44/complete {}']);
    expect(headers).toEqual(['2', '2']);
    expect(sent).toEqual(['/documents/uploads/44/file plans.pdf']);
  });
  it('sends the file again when complete answers 409 file_not_uploaded', async () => {
    let completes = 0; let sends = 0;
    const api = { startUpload: async () => slot, completeUpload: async () => { completes += 1; if (completes === 1) throw new ApiError('not there', 409, { code: 'file_not_uploaded', message: 'not there' }); return version; } };
    const made = await uploadDocumentFile(api, API, 9, file('plans.pdf'), { send: async () => { sends += 1; } });
    expect(made.version_number).toBe(3);
    expect([sends, completes]).toEqual([2, 2]);
  });
});

describe('upload error wording', () => {
  it('shows the message from an object detail, never "[object Object]"', async () => {
    const client = createApiClient({ baseUrl: API, fetch: async () => reply(422, { detail: { code: 'file_type_not_allowed', message: 'Files of type .exe are not accepted.' } }) });
    const error = await createDocumentsApi(client).startUpload(9, { filename: 'a.exe', size_bytes: 1 }).catch((cause: unknown) => cause);
    expect(uploadErrorMessage(error)).toBe('Files of type .exe are not accepted.');
    expect(String((error as Error).message)).not.toContain('[object');
  });
  it('covers the other documented replies', () => {
    expect(uploadErrorMessage(new ApiError('x', 413, { code: 'file_too_large', message: 'This file is larger than 250 MB.' }))).toBe('This file is larger than 250 MB.');
    expect(uploadErrorMessage(new ApiError('x', 422, { code: 'file_contents_mismatch' }))).toBe("The file's contents don't match its type, so it was not accepted.");
    expect(uploadErrorMessage(new ApiError('File storage is not configured', 503, 'File storage is not configured'))).toBe('File storage is not configured');
    expect(uploadErrorMessage(new ApiError('Insufficient permissions', 403, 'Insufficient permissions'))).toBe(NO_UPLOAD_PERMISSION);
    expect(uploadErrorMessage(new ApiError(String({}), 500, {}))).not.toContain('[object');
  });
  it('reads the Participant Pro details from a 402 on an older version', () => {
    const locked = upgradeFromError(new ApiError('x', 402, { code: 'upgrade_required', label: 'Participant Pro', description: 'Full version history', message: 'Upgrade to see earlier versions.' }));
    expect(locked?.label).toBe('Participant Pro');
    expect(upgradeFromError(new ApiError('x', 402, { code: 'subscription_required' }))).toBeNull();
    expect(upgradeFromError(new ApiError('x', 404, 'Not found'))).toBeNull();
  });
});

describe('version and storage wording', () => {
  it('uses the revision label, or v{N} without one', () => {
    expect(versionLabel(version)).toBe('Rev B');
    expect(versionLabel({ version_number: 2, revision_label: null })).toBe('v2');
    expect(versionLine({ ...version, revision_label: null, uploaded_at: null })).toBe('v3 · plans.pdf · 1.2 MB');
  });
  it('words sizes in KB below 1 MB and MB above', () => {
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
  it('renders the locked row with the upgrade details and a disabled Subscribe button', () => {
    const html = renderToStaticMarkup(<LockedVersions hidden={3} upgrade={{ label: 'Participant Pro', description: 'See every earlier version of shared documents.' }} />);
    expect(html).toContain('3 earlier versions are available with Participant Pro');
    expect(html).toContain('See every earlier version of shared documents.');
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Subscribe \(coming soon\)<\/button>/);
    expect(renderToStaticMarkup(<LockedVersions hidden={1} upgrade={null} />)).toContain('1 earlier version is available with Participant Pro');
    expect(renderToStaticMarkup(<LockedVersions hidden={0} upgrade={null} />)).toBe('');
  });
  it('shows the allowance with a bar, or the no-allowance line', () => {
    const gb = 1024 ** 3;
    expect(storageAllowanceLine({ allowance_bytes: 5 * gb, percent_used: 12.34 })).toBe('of 5.00 GB (12.3%)');
    const withAllowance = renderToStaticMarkup(<StorageSummary storage={{ organisation_id: 2, plan: 'starter', used_bytes: 300 * 1024 * 1024, allowance_bytes: 5 * gb, percent_used: 5.9 }} />);
    expect(withAllowance).toContain('300.0 MB');
    expect(withAllowance).toContain('of 5.00 GB (5.9%)');
    expect(withAllowance).toContain('role="progressbar"');
    const none = renderToStaticMarkup(<StorageSummary storage={{ organisation_id: 2, plan: 'starter', used_bytes: 2 * gb, allowance_bytes: null, percent_used: null }} />);
    expect(none).toContain('2.00 GB');
    expect(none).toContain('No allowance set for your plan');
    expect(none).not.toContain('role="progressbar"');
  });
});
