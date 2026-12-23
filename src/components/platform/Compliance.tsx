/** Trade compliance screens: a company's own documents, the builder's review lists, the project tab and the hire gate. */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { CalendarDays, Camera, FileUp, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useLiveIdentity, useLiveSession } from '@/components/access/OrganisationSwitcher';
import { CardGridSkeleton, ListSkeleton, PanelSkeleton } from '@/components/app/PageSkeleton';
import { PageHeading, Panel, StatusPill } from '@/components/app/primitives';
import { handleDashboardAuthError } from '@/components/app/useDashboardLive';
import { ChoiceCards, DateField, Field, FormActions, FormSheet, MoreDetails, NotesField, Section } from '@/components/forms/FormKit';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { ApiError } from '@/lib/api/apiClient';
import { API_URL } from '@/lib/api/config';
import { createComplianceApi, type ApiComplianceDocument, type ApiComplianceType, type ApiId, type ApiTradeCompliance, type ComplianceApi } from '@/lib/api/foresiteApi';
import { formatAuDate, fromIsoDay, toIsoDay } from '@/lib/form-kit';
import { approveHiringAnyway, canManageDocuments, canReview, checkComplianceFile, COMPLIANCE_ACCEPT, COMPLIANCE_TYPES, complianceErrorMessage, createDocumentBody, day, daysLeftLine, emptyComplianceForm, EXPIRY_CHIPS, expiryChipDate, expiryLine, formFromDocument, isPerProject, myDocumentTypes, overrideBy, reasonIssue, reviewChip, reviewingBuilderName, sampleComplianceApi, sampleSend, typeLabel, updateDocumentBody, uploadComplianceFile, type Blocked, type ComplianceForm } from '@/lib/services/compliance';
import { formatMoment } from '@/lib/services/defects';
import { formatBytes, slotUrl, type SendFile } from '@/lib/services/documentFiles';
import { activeMembership, ORGANISATION_CHANGE_EVENT } from '@/lib/services/liveAuth';
import { isNoticeError, liveClient } from '@/lib/services/liveClient';
import { cn } from '@/lib/utils';
import { BlockedDetails, CompanyChip, DocumentRow, DocumentStatusChip, ExpiredFlag, ItemChip, OverrideActions, RejectActions, StateChip, typeIcon } from './ComplianceParts';
import { usePlatform } from './PlatformProvider';
import { useBilling } from '@/components/billing/useBilling';

export const COMPLIANCE_CHANGE_EVENT = 'foresite:compliance-change';
const announce = () => window.dispatchEvent(new CustomEvent(COMPLIANCE_CHANGE_EVENT));
type ProjectChoice = { id: string; name: string };
export type ComplianceContext = { ready: boolean; live: boolean; api: ComplianceApi; role: string; send: SendFile | undefined; projects: ProjectChoice[] };
/** Live sessions use the Foresite server; sample mode answers the same calls from illustrative records. */
export function useCompliance(): ComplianceContext {
  const session = useLiveSession();
  const live = useLiveIdentity() !== null;
  const { role, records } = usePlatform();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const liveRole = session ? activeMembership(session)?.role ?? session.me.role ?? '' : '';
  const projects = useMemo(() => records.flatMap(record => (record.kind !== 'Project' ? [] : live ? (record.remote ? [{ id: String(record.remote.id), name: record.title }] : []) : [{ id: record.id, name: record.title }])), [records, live]);
  return useMemo(() => ({ ready, live, api: live ? createComplianceApi(liveClient()) : sampleComplianceApi(), role: live ? liveRole : role, send: live ? undefined : sampleSend, projects }), [ready, live, liveRole, role, projects]);
}
/** Sign-in and organisation problems leave the page; subscription cards are shown by the app shell. */
const quiet = (error: unknown) => handleDashboardAuthError(error) || isNoticeError(error);
const notBuilt = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 501);
const NOT_YET = 'Compliance is not available from the server yet. It will appear here once it is.';

function useLoad<T>(ask: (() => Promise<T>) | null, key: string, fallback: string) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({ data: null, error: null });
  const [tick, setTick] = useState(0);
  const work = useRef(ask); work.current = ask;
  const last = useRef(key);
  useEffect(() => {
    if (last.current !== key) { last.current = key; setState({ data: null, error: null }); }
    const run = work.current;
    if (!run) return;
    let cancelled = false;
    run().then(data => { if (!cancelled) setState({ data, error: null }); }, error => { if (!cancelled && !quiet(error)) setState(current => ({ data: current.data, error: notBuilt(error) ? NOT_YET : complianceErrorMessage(error, fallback) })); });
    return () => { cancelled = true; };
    // `fallback` is wording only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick]);
  const reload = useCallback(() => setTick(count => count + 1), []);
  useEffect(() => { window.addEventListener(ORGANISATION_CHANGE_EVENT, reload); return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, reload); }, [reload]);
  return { ...state, reload };
}
function useTypes(ctx: ComplianceContext): readonly ApiComplianceType[] {
  const { data } = useLoad(ctx.ready ? () => ctx.api.types().catch(() => [...COMPLIANCE_TYPES]) : null, `types:${ctx.ready}:${ctx.live}`, '');
  return data?.length ? data : COMPLIANCE_TYPES;
}
const Notice = ({ children }: { children: ReactNode }) => <p role="status" className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">{children}</p>;
const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{children}</p>;
type UploadState = { name: string; percent: number } | null;
const UploadLine = ({ state }: { state: UploadState }) => (state ? <div role="status" className="space-y-1.5 text-sm text-muted-foreground"><p>Uploading {state.name}… {state.percent}%</p><Progress value={state.percent} aria-label="Upload progress" /></div> : null);

/** Opens a fresh five-minute link. The tab is opened during the click so the browser allows it; the link is never kept. */
async function openFile(api: ComplianceApi, id: ApiId) {
  const tab = window.open('', '_blank');
  try {
    const { url } = await api.download(id);
    const address = slotUrl(url, API_URL ?? '');
    if (tab) { tab.opener = null; tab.location.href = address; } else window.location.assign(address);
  } catch (error) { tab?.close(); if (!quiet(error)) toast.error(complianceErrorMessage(error, 'The file could not be opened.')); }
}

/** Approve and Reject for a builder; rejecting asks for a reason of at least 3 characters. */
function useReview(ctx: ComplianceContext, onDone: () => void) {
  const [target, setTarget] = useState<ApiId | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function decide(id: ApiId, decision: 'approved' | 'rejected', why?: string) {
    if (busy) return false;
    setBusy(true); setError(null);
    try { await ctx.api.review(id, why ? { decision, reason: why } : { decision }); toast.success(decision === 'approved' ? 'Document approved' : 'Document rejected. The trade has been told why.'); announce(); onDone(); return true; }
    catch (cause) { if (!quiet(cause)) { const text = complianceErrorMessage(cause); if (decision === 'rejected') setError(text); else toast.error(text); } return false; }
    finally { setBusy(false); }
  }
  const element = <FormSheet open={target !== null} locked={busy} onClose={() => setTarget(null)} title="Reject document" helper="Say what is wrong. The trade is emailed your reason."
    onSubmit={(event: FormEvent) => { event.preventDefault(); if (target === null || reasonIssue(reason)) return; void decide(target, 'rejected', reason.trim()).then(done => { if (done) { setTarget(null); setReason(''); } }); }}
    footer={<RejectActions reason={reason} busy={busy} onCancel={() => setTarget(null)} />}>
    <Field label="Reason" htmlFor="compliance-reject-reason" required hint="What the trade needs to fix, such as a clearer photo or a current certificate."><NotesField id="compliance-reject-reason" label="Reason for rejecting" value={reason} limit={1000} placeholder="e.g. The certificate shown expired last month" onChange={value => { setReason(value); setError(null); }} /></Field>
    {error && <Problem>{error}</Problem>}
  </FormSheet>;
  return { busy, approve: (id: ApiId) => void decide(id, 'approved'), reject: (id: ApiId) => { setReason(''); setError(null); setTarget(id); }, element };
}

/** Expiry: quick chips counted from today, a calendar for anything else, or no expiry. */
function ExpiryField({ value, onChange, today }: { value: string; onChange: (value: string) => void; today: Date }) {
  const [open, setOpen] = useState(false);
  const chip = (on: boolean) => cn('min-h-11 cursor-pointer rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'border-azure bg-azure/10 font-semibold' : 'border-border bg-card hover:border-azure/50');
  const active = EXPIRY_CHIPS.find(item => expiryChipDate(item.months, today) === value);
  const selected = fromIsoDay(value);
  return <div className="space-y-2">
    <div role="group" aria-label="Expiry date quick choices" className="flex flex-wrap gap-2">
      {EXPIRY_CHIPS.map(item => <button key={item.label} type="button" aria-pressed={active === item} onClick={() => onChange(expiryChipDate(item.months, today))} className={chip(active === item)}>{item.label}</button>)}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><button type="button" aria-label="Expiry date: pick a date" className={cn(chip(Boolean(value) && !active), 'inline-flex items-center gap-2')}><CalendarDays className="h-4 w-4" />{value && !active ? formatAuDate(value) : 'Custom'}</button></PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" {...(selected ? { selected, defaultMonth: selected } : { defaultMonth: today })} onSelect={picked => { if (picked) { onChange(toIsoDay(picked)); setOpen(false); } }} /></PopoverContent>
      </Popover>
      <button type="button" aria-pressed={!value} onClick={() => onChange('')} className={chip(!value)}>No expiry</button>
    </div>
    <p aria-live="polite" className="text-sm text-muted-foreground">{value ? <>Expires <span className="font-medium text-foreground">{formatAuDate(value)}</span></> : 'No expiry date'}</p>
  </div>;
}

/** Camera first (it opens the camera on a phone), then the file chooser. */
function FilePicker({ file, onFile, problem }: { file: File | null; onFile: (file: File | null) => void; problem: string | null }) {
  const camera = useRef<HTMLInputElement>(null); const chooser = useRef<HTMLInputElement>(null);
  return <div className="space-y-2" data-testid="compliance-file">
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label="Document: take a photo" onChange={event => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
    <input ref={chooser} type="file" accept={COMPLIANCE_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Document: choose a file" onChange={event => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
    <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-azure/50 bg-azure/5 p-3">
      <Button type="button" size="lg" className="h-12" data-autofocus onClick={() => camera.current?.click()}><Camera /> Take a photo</Button>
      <Button type="button" size="lg" className="h-12" variant="outline" onClick={() => chooser.current?.click()}><FileUp /> Choose a file</Button>
      {file && <span className="min-w-0 basis-full text-sm"><span className="block break-all font-medium">{file.name}</span><span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span></span>}
    </div>
    {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
  </div>;
}

function DocumentFormSheet({ open, editing, defaultType, ctx, types, onClose, onSaved }: { open: boolean; editing: ApiComplianceDocument | null; defaultType: string; ctx: ComplianceContext; types: readonly ApiComplianceType[]; onClose: () => void; onSaved: (doc: ApiComplianceDocument) => void }) {
  const [form, setForm] = useState<ComplianceForm>(emptyComplianceForm());
  const [file, setFile] = useState<File | null>(null);
  const [tried, setTried] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>(null);
  const today = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    setForm(editing ? formFromDocument(editing) : emptyComplianceForm(defaultType)); setFile(null); setTried(false); setError(null); setUpload(null); setMore(Boolean(editing?.title || editing?.issued_at));
    // The form is filled once each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);
  const set = (patch: Partial<ComplianceForm>) => setForm(current => ({ ...current, ...patch }));
  const perProject = isPerProject(types, form.docType);
  const fileProblem = file ? checkComplianceFile(file) : null;
  const issues = { type: form.docType ? null : 'Choose what kind of document this is.', file: editing || file ? fileProblem : 'Add a photo or file of the document.', project: !editing && perProject && !form.projectId ? 'Choose the project this SWMS is for.' : null };

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (issues.type || issues.file || issues.project) { setTried(true); return; }
    setBusy(true); setError(null);
    try {
      if (editing) { const body = updateDocumentBody(editing, form); const saved = Object.keys(body).length ? await ctx.api.updateDocument(editing.document_id, body) : editing; toast.success('Document updated'); announce(); onSaved(saved ?? editing); return; }
      const made = await ctx.api.createDocument(createDocumentBody(form, perProject));
      let saved = made;
      try { if (file) saved = await uploadComplianceFile(ctx.api, API_URL ?? '', made.document_id, file, { onProgress: percent => setUpload({ name: file.name, percent }), ...(ctx.send ? { send: ctx.send } : {}) }) ?? made; toast.success('Document added. Builders will review it.'); }
      catch (cause) { if (!quiet(cause)) toast.error(`The details were saved, but the file was not uploaded: ${complianceErrorMessage(cause, 'Please try again.')} Open the document to add the file.`); }
      announce(); onSaved(saved);
    } catch (cause) { if (!quiet(cause)) setError(complianceErrorMessage(cause, 'The document could not be saved. Please try again.')); }
    finally { setUpload(null); setBusy(false); }
  }

  return <FormSheet open={open} locked={busy} onClose={onClose} title={editing ? 'Edit document details' : 'Add document'} helper={editing ? 'Changing the number or dates sends the document back for review.' : 'A photo or file and its expiry date are enough.'} onSubmit={submit}
    footer={<FormActions onCancel={onClose} busy={busy} label={editing ? 'Save changes' : 'Add document'} />}>
    {editing ? <Field label="Type"><p className="text-sm text-muted-foreground">{typeLabel(types, editing.doc_type, editing.label)}</p></Field>
      : <Field label="Type" required hint="What kind of document this is." error={tried ? issues.type : null}><ChoiceCards label="Type" columns="grid-cols-1 sm:grid-cols-2" value={form.docType} options={types.map(type => ({ value: type.doc_type, label: type.label, icon: typeIcon(type.doc_type) }))} onChange={value => set({ docType: value, projectId: '' })} /></Field>}
    {!editing && <Field label="Photo or file" required hint="Take a photo of the document or choose a PDF or image, up to 250 MB." error={tried && !file ? issues.file : null}><FilePicker file={file} onFile={setFile} problem={fileProblem} /></Field>}
    <Section title="The details">
      {!editing && perProject && <Field label="Project" required hint="A SWMS belongs to one project." error={tried ? issues.project : null}>
        {ctx.projects.length ? <ChoiceCards label="Project" variant="segmented" value={form.projectId} options={ctx.projects.map(project => ({ value: project.id, label: project.name }))} onChange={value => set({ projectId: value })} /> : <p className="text-sm text-muted-foreground">You are not on any projects yet.</p>}
      </Field>}
      <Field label="Expiry date" hint="When the document stops being valid. Builders are warned before it expires."><ExpiryField value={form.expiresAt} today={today} onChange={value => set({ expiresAt: value })} /></Field>
      <Field label="Document number" htmlFor="compliance-number" hint="The policy, licence or ticket number printed on it."><Input id="compliance-number" className="h-11 text-base" maxLength={120} autoComplete="off" placeholder="e.g. PL-448120" value={form.documentNumber} onChange={event => set({ documentNumber: event.target.value })} /></Field>
    </Section>
    <MoreDetails open={more} onOpenChange={setMore}>
      <Field label="Issue date" hint="When it was issued, if it shows one."><DateField label="Issue date" value={form.issuedAt} today={today} chips={['Today', 'No date']} onChange={value => set({ issuedAt: value })} /></Field>
      <Field label="Title" htmlFor="compliance-title" hint="A name of your own, such as the insurer."><Input id="compliance-title" className="h-11 text-base" maxLength={160} placeholder="e.g. QBE policy 2026–27" value={form.title} onChange={event => set({ title: event.target.value })} /></Field>
    </MoreDetails>
    <UploadLine state={upload} />
    {error && <Problem>{error}</Problem>}
  </FormSheet>;
}

function Detail({ label, children }: { label: string; children: ReactNode }) { return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm text-foreground">{children}</dd></div>; }

/** One document: its details and file, with the owner's or the builder's buttons. */
export function ComplianceDocumentSheet({ id, view, ctx, types, onClose, onChanged }: { id: ApiId | null; view: 'owner' | 'builder'; ctx: ComplianceContext; types: readonly ApiComplianceType[]; onClose: () => void; onChanged: () => void }) {
  const { data: doc, error, reload } = useLoad(id !== null ? () => ctx.api.document(id) : null, `doc:${id}`, 'This document could not be loaded.');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [upload, setUpload] = useState<UploadState>(null);
  const replace = useRef<HTMLInputElement>(null);
  const changed = () => { reload(); onChanged(); };
  const review = useReview(ctx, changed);
  const mayManage = view === 'owner' && canManageDocuments(ctx.role);
  const mayReview = view === 'builder' && canReview(ctx.role);
  const hasFile = doc ? !doc.file_status || doc.file_status === 'ready' : false;
  async function replaceFile(file: File | undefined) {
    if (!file || id === null || busy) return;
    const problem = checkComplianceFile(file);
    if (problem) { toast.error(problem); return; }
    setBusy(true);
    try { await uploadComplianceFile(ctx.api, API_URL ?? '', id, file, { onProgress: percent => setUpload({ name: file.name, percent }), ...(ctx.send ? { send: ctx.send } : {}) }); toast.success('File uploaded. It will be reviewed again.'); announce(); changed(); }
    catch (cause) { if (!quiet(cause)) toast.error(complianceErrorMessage(cause, 'The file could not be uploaded.')); }
    finally { setUpload(null); setBusy(false); }
  }
  async function remove() {
    if (id === null) return;
    setBusy(true);
    try { await ctx.api.removeDocument(id); toast.success('Document deleted'); announce(); onChanged(); onClose(); }
    catch (cause) { if (!quiet(cause)) toast.error(complianceErrorMessage(cause)); }
    finally { setBusy(false); }
  }
  const label = doc ? typeLabel(types, doc.doc_type, doc.label) : 'Document';
  const projectName = doc?.project_id != null ? ctx.projects.find(project => project.id === String(doc.project_id))?.name ?? `Project ${doc.project_id}` : '';
  return <>
    <Sheet open={id !== null} onOpenChange={value => { if (!value && !busy) onClose(); }}><SheetContent className="w-full overflow-y-auto sm:max-w-xl" data-testid="compliance-document">
      <SheetTitle className="pr-8">{label}</SheetTitle>
      <SheetDescription>{doc ? [view === 'builder' ? doc.owner_name : '', doc.title, projectName].filter(Boolean).join(' · ') || 'Compliance document' : 'Loading the document…'}</SheetDescription>
      {error && <div className="mt-4"><Notice>{error}</Notice></div>}
      {!doc ? !error && <div className="mt-6"><PanelSkeleton lines={5} label="Loading document" /></div> : <div className="mt-5 space-y-6">
        <div className="flex flex-wrap items-center gap-2"><DocumentStatusChip doc={doc} view={view} /></div>
        <ExpiredFlag doc={doc} />
        <div className="flex flex-wrap gap-2">
          {hasFile && <Button type="button" size="lg" className="h-12" disabled={busy} onClick={() => void openFile(ctx.api, doc.document_id)}>View file</Button>}
          {mayReview && hasFile && doc.review_status !== 'approved' && <Button type="button" size="lg" className="h-12" disabled={busy || review.busy} onClick={() => review.approve(doc.document_id)}>Approve</Button>}
          {mayReview && hasFile && doc.review_status !== 'rejected' && <Button type="button" size="lg" className="h-12" variant="outline" disabled={busy || review.busy} onClick={() => review.reject(doc.document_id)}>Reject</Button>}
          {mayManage && <>
            <input ref={replace} type="file" accept={COMPLIANCE_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Replace file" onChange={event => { void replaceFile(event.target.files?.[0]); event.target.value = ''; }} />
            <Button type="button" size="lg" className="h-12" variant="outline" disabled={busy} onClick={() => replace.current?.click()}>{hasFile ? 'Replace file' : 'Add file'}</Button>
            <Button type="button" size="lg" className="h-12" variant="outline" disabled={busy} onClick={() => setEditing(true)}>Edit details</Button>
            <Button type="button" size="lg" variant="ghost" disabled={busy} className="h-12 text-destructive hover:text-destructive" onClick={() => setConfirmDelete(true)}>Delete</Button>
          </>}
        </div>
        <UploadLine state={upload} />
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          {view === 'builder' && <Detail label="Company">{doc.owner_name || 'Trade company'}</Detail>}
          <Detail label="Document number">{doc.document_number || 'Not recorded'}</Detail>
          <Detail label="Issued">{day(doc.issued_at) || 'Not recorded'}</Detail>
          <Detail label="Expiry">{expiryLine(doc)}{doc.expires_at && daysLeftLine(doc) && doc.expiry !== 'expired' ? ` · ${daysLeftLine(doc)}` : ''}</Detail>
          {projectName && <Detail label="Project">{projectName}</Detail>}
          <Detail label="File">{hasFile ? [doc.filename, doc.size_bytes ? formatBytes(doc.size_bytes) : '', day(doc.uploaded_at)].filter(Boolean).join(' · ') || 'Uploaded' : 'No file yet'}</Detail>
        </dl>
        {view === 'owner' && <section aria-label="Builder reviews" className="space-y-3"><h3 className="text-sm font-semibold">Builder reviews</h3>
          {(doc.reviews ?? []).length ? <ul className="space-y-2">{(doc.reviews ?? []).map((item, index) => { const chip = reviewChip(item); return <li key={index} className="rounded-lg border border-border p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="break-words text-sm font-medium">{reviewingBuilderName(item)}</span><StatusPill tone={chip.tone}>{chip.label}</StatusPill></div>
            {item.reason && <p className="mt-1 break-words text-sm text-muted-foreground">Reason: {item.reason}</p>}
            {item.reviewed_at && <p className="mt-1 text-xs text-muted-foreground">{formatMoment(item.reviewed_at)}</p>}
          </li>; })}</ul> : <p className="text-sm text-muted-foreground">No builder has reviewed this yet.</p>}
        </section>}
        {view === 'owner' && !mayManage && <Notice>Owners, Administrators, Project Managers and Supervisors of your company can change this document.</Notice>}
      </div>}
    </SheetContent></Sheet>
    {review.element}
    <DocumentFormSheet open={editing} editing={doc} defaultType="" ctx={ctx} types={types} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); changed(); }} />
    <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Delete this document?</AlertDialogTitle><AlertDialogDescription>{label} and its file will be removed. Builders will see it as missing. This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction onClick={() => void remove()}>Delete document</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </>;
}

/** A trade company's own documents: one card per document type. */
export function MyCompliance({ ctx }: { ctx: ComplianceContext }) {
  const types = useTypes(ctx);
  const session = useLiveSession();
  const organisation = session ? activeMembership(session)?.organisation_id : '';
  const requirements = useLoad(ctx.ready && ctx.live ? () => createComplianceApi(liveClient()).myRequirements() : null, `my-requirements:${ctx.ready}:${ctx.live}:${organisation}`, 'Your requirements could not be loaded.');
  const groups = myDocumentTypes(types, ctx.live ? requirements.data : null);
  const { data: documents, error, reload } = useLoad(ctx.ready ? () => ctx.api.documents() : null, `mine:${ctx.ready}:${ctx.live}`, 'Your documents could not be loaded.');
  const [open, setOpen] = useState<ApiId | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const mayManage = canManageDocuments(ctx.role);
  const cards = (shown: readonly ApiComplianceType[]) => <ul className="grid gap-4 md:grid-cols-2">{shown.map(type => { const Icon = typeIcon(type.doc_type); const list = (documents ?? []).filter(doc => doc.doc_type === type.doc_type); const builders = groups.required.find(item => item.type.doc_type === type.doc_type)?.builders ?? []; return <li key={type.doc_type} data-testid="compliance-card" className="rounded-xl border border-border bg-card shadow-panel">
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 pt-4"><span className="grid h-10 w-10 place-items-center rounded-lg bg-azure/10 text-azure"><Icon className="h-5 w-5" aria-hidden="true" /></span><h3 className="break-words text-sm font-semibold">{type.label}</h3></div>
    {groups.required.some(item => item.type.doc_type === type.doc_type) && <p className="break-words px-4 pt-2 text-xs text-muted-foreground">Required by: {builders.join(', ')}</p>}
    {list.length ? <ul className="mt-2 divide-y divide-border">{list.map(doc => <li key={String(doc.document_id)}>
      <button type="button" aria-label={`Open ${type.label}${doc.title ? ` ${doc.title}` : ''}`} onClick={() => setOpen(doc.document_id)} className="grid min-h-14 w-full cursor-pointer gap-1.5 px-4 py-3 text-left outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex flex-wrap items-center gap-2"><DocumentStatusChip doc={doc} view="owner" /></span>
        <span className="break-words text-xs text-muted-foreground">{[doc.title, doc.document_number ? `No. ${doc.document_number}` : '', expiryLine(doc), doc.project_id != null ? ctx.projects.find(project => project.id === String(doc.project_id))?.name : ''].filter(Boolean).join(' · ')}</span>
        <ExpiredFlag doc={doc} />
      </button>
    </li>)}</ul> : <p className="px-4 pt-2 text-sm text-muted-foreground">Not added yet.</p>}
    <div className="p-4 pt-3">{mayManage && <Button type="button" variant="outline" className="min-h-11" aria-label={`Add ${type.label}`} onClick={() => setAdding(type.doc_type)}><Plus /> {list.length ? 'Add another' : 'Add'}</Button>}</div>
  </li>; })}</ul>;
  return <div className="space-y-5">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
      <p className="text-sm text-muted-foreground">Keep your insurance, licences, tickets and SWMS current. Builders you work for review them.</p>
      {mayManage && <Button size="lg" className="h-12" onClick={() => setAdding('')}><Plus /> Add document</Button>}
    </div>
    {!mayManage && ctx.ready && <Notice>Owners, Administrators, Project Managers and Supervisors of your company can add and change documents.</Notice>}
    {error && <Notice>{error}</Notice>}
    {requirements.error && <Notice>{requirements.error}</Notice>}
    {documents === null ? !error && <CardGridSkeleton cards={4} label="Loading your documents" className="grid gap-4 md:grid-cols-2" />
      : groups.required.length ? <>{cards(groups.required.map(item => item.type))}{groups.other.length > 0 && <details><summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold">Other documents you can add</summary>{cards(groups.other)}</details>}</> : cards(types)}
    <ComplianceDocumentSheet id={open} view="owner" ctx={ctx} types={types} onClose={() => setOpen(null)} onChanged={reload} />
    <DocumentFormSheet open={adding !== null} editing={null} defaultType={adding ?? ''} ctx={ctx} types={groups.ordered} onClose={() => setAdding(null)} onSaved={doc => { setAdding(null); reload(); setOpen(doc.document_id); }} />
  </div>;
}

const EXPIRY_WINDOWS = [30, 60, 90];
/** The builder's lists across every project: documents waiting for review and documents expiring soon. */
export function TradesToReview({ ctx }: { ctx: ComplianceContext }) {
  const types = useTypes(ctx);
  const [span, setSpan] = useState(30);
  const queue = useLoad(ctx.ready ? () => ctx.api.reviewQueue() : null, `queue:${ctx.ready}:${ctx.live}`, 'The review list could not be loaded.');
  const expiring = useLoad(ctx.ready ? () => ctx.api.expiring(span) : null, `expiring:${ctx.ready}:${ctx.live}:${span}`, 'The expiring list could not be loaded.');
  const [open, setOpen] = useState<ApiId | null>(null);
  const reload = () => { queue.reload(); expiring.reload(); };
  return <div className="grid gap-4 xl:grid-cols-2">
    <Panel title={`Waiting for review${queue.data ? ` · ${queue.data.length}` : ''}`} subtitle="New and changed documents from your trades" bodyClassName="p-0">
      {queue.error ? <div className="p-4"><Notice>{queue.error}</Notice></div> : queue.data === null ? <ListSkeleton rows={3} label="Loading review list" />
        : queue.data.length ? <ul className="divide-y divide-border" data-testid="review-queue">{queue.data.map(doc => <DocumentRow key={String(doc.document_id)} doc={doc} types={types} view="builder" lead={doc.owner_name || 'Trade company'} onOpen={() => setOpen(doc.document_id)} />)}</ul>
        : <p className="p-6 text-center text-sm text-muted-foreground">Nothing is waiting for review.</p>}
    </Panel>
    <Panel title="Expiring soon" subtitle="Soonest first, including documents that have already expired" bodyClassName="p-0"
      action={<div role="group" aria-label="Expiring within" className="flex gap-1">{EXPIRY_WINDOWS.map(count => <Button key={count} type="button" size="sm" variant={span === count ? 'secondary' : 'ghost'} aria-pressed={span === count} onClick={() => setSpan(count)}>{count} days</Button>)}</div>}>
      {expiring.error ? <div className="p-4"><Notice>{expiring.error}</Notice></div> : expiring.data === null ? <ListSkeleton rows={3} label="Loading expiring documents" />
        : expiring.data.length ? <ul className="divide-y divide-border" data-testid="expiring-list">{expiring.data.map(doc => <li key={String(doc.document_id)}>
          <button type="button" aria-label={`Open ${doc.owner_name ?? 'Trade company'} ${typeLabel(types, doc.doc_type, doc.label)}`} onClick={() => setOpen(doc.document_id)} className="grid min-h-14 w-full cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring">
            <span className="min-w-0"><span className="block break-words text-sm font-medium">{doc.owner_name || 'Trade company'}</span><span className="block break-words text-xs text-muted-foreground">{typeLabel(types, doc.doc_type, doc.label)} · {expiryLine(doc)}</span></span>
            <StateChip state={doc.expiry === 'expired' ? 'expired' : 'expiring_soon'} daysLeft={doc.days_left} />
          </button>
        </li>)}</ul> : <p className="p-6 text-center text-sm text-muted-foreground">Nothing expires in the next {span} days.</p>}
    </Panel>
    <ComplianceDocumentSheet id={open} view="builder" ctx={ctx} types={types} onClose={() => setOpen(null)} onChanged={reload} />
  </div>;
}

/** The Compliance page: your own company's documents, and the trades you review as a builder. */
export function CompliancePage() {
  const ctx = useCompliance();
  // A company that is not billed joined by invitation, so it is a trade or client company: it opens on its own documents.
  const { billing } = useBilling(ctx.live);
  const outside = /^(trade contractor|trade|client)$/i.test(ctx.role.trim()) || (ctx.live && billing?.billing_required === false);
  const [tab, setTab] = useState<'review' | 'ours' | null>(null);
  const shown = tab ?? (outside ? 'ours' : 'review');
  return <div className="space-y-6">
    <PageHeading title="Compliance" meta="Insurance, licences, tickets and SWMS" />
    {!ctx.live && ctx.ready && <p className="text-xs text-muted-foreground">Sample records. Nothing here is sent or saved.</p>}
    <div role="tablist" aria-label="Compliance sections" className="flex flex-wrap gap-1">
      {([['review', 'Trades to review'], ['ours', 'Our documents']] as const).map(([key, label]) => <Button key={key} role="tab" aria-selected={shown === key} variant={shown === key ? 'secondary' : 'ghost'} className="min-h-11" onClick={() => setTab(key)}>{label}</Button>)}
    </div>
    {!ctx.ready ? <CardGridSkeleton cards={2} label="Loading compliance" className="grid gap-4 md:grid-cols-2" /> : shown === 'ours' ? <MyCompliance ctx={ctx} /> : <TradesToReview ctx={ctx} />}
  </div>;
}

/** A project's Compliance tab: each trade company's standing, and what this project requires. */
export function ProjectCompliance({ projectId }: { projectId: ApiId }) {
  const ctx = useCompliance();
  const types = useTypes(ctx);
  const standing = useLoad(ctx.ready ? () => ctx.api.projectCompliance(projectId) : null, `standing:${ctx.ready}:${ctx.live}:${projectId}`, 'Compliance for this project could not be loaded.');
  const [company, setCompany] = useState<string | null>(null);
  const mayReview = canReview(ctx.role);
  const trades = standing.data?.trades ?? [];
  const chosen = trades.find(trade => String(trade.organisation_id) === company) ?? null;
  return <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
    <Panel title="Trade companies" subtitle="Tap a company to see its documents" bodyClassName="p-0">
      {standing.error ? <div className="p-4"><Notice>{standing.error}</Notice></div> : standing.data === null ? <ListSkeleton rows={3} label="Loading trade companies" />
        : trades.length ? <ul className="divide-y divide-border" data-testid="project-compliance">{trades.map(trade => <li key={String(trade.organisation_id)}>
          <button type="button" aria-label={`Open ${trade.name ?? 'trade company'}`} onClick={() => setCompany(String(trade.organisation_id))} className="grid min-h-14 w-full cursor-pointer gap-2 px-4 py-3 text-left outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><span className="break-words text-sm font-semibold">{trade.name || `Company ${trade.organisation_id}`}</span><CompanyChip trade={trade} /></span>
            <span className="flex flex-wrap gap-1.5">{(trade.items ?? []).map(item => <ItemChip key={item.doc_type} item={item} types={types} />)}</span>
          </button>
        </li>)}</ul> : <p className="p-6 text-center text-sm text-muted-foreground">No trade companies are on this project yet.</p>}
    </Panel>
    <RequirementsPanel ctx={ctx} projectId={projectId} types={types} mayEdit={mayReview} onSaved={standing.reload} />
    <CompanySheet trade={chosen} ctx={ctx} projectId={projectId} types={types} mayReview={mayReview} onClose={() => setCompany(null)} onChanged={standing.reload} />
  </div>;
}

function RequirementsPanel({ ctx, projectId, types, mayEdit, onSaved }: { ctx: ComplianceContext; projectId: ApiId; types: readonly ApiComplianceType[]; mayEdit: boolean; onSaved: () => void }) {
  const { data, error, reload } = useLoad(ctx.ready ? () => ctx.api.requirements(projectId) : null, `requirements:${ctx.ready}:${ctx.live}:${projectId}`, 'The requirements could not be loaded.');
  const [ticked, setTicked] = useState<Set<string> | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setTicked(data ? new Set((data.requirements ?? []).filter(item => item.required).map(item => item.doc_type)) : null); }, [data]);
  const rows = data?.requirements ?? [];
  const before = rows.filter(item => item.required).map(item => item.doc_type).sort().join(',');
  const dirty = ticked !== null && [...ticked].sort().join(',') !== before;
  async function save() {
    if (!ticked || busy) return;
    setBusy(true);
    try { await ctx.api.saveRequirements(projectId, [...ticked].map(docType => ({ doc_type: docType, required: true }))); toast.success('Requirements saved'); reload(); onSaved(); }
    catch (cause) { if (!quiet(cause)) toast.error(complianceErrorMessage(cause, 'The requirements could not be saved.')); }
    finally { setBusy(false); }
  }
  return <Panel title="What's required" subtitle="Documents every trade on this project must have">
    {error ? <Notice>{error}</Notice> : !data || !ticked ? <PanelSkeleton lines={4} label="Loading requirements" /> : <div className="space-y-4" data-testid="requirements">
      <ul className="space-y-1">{rows.map(item => { const id = `requirement-${item.doc_type}`; return <li key={item.doc_type}><label htmlFor={id} className={cn('flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm', mayEdit ? 'cursor-pointer hover:bg-surface' : 'text-muted-foreground')}>
        <Checkbox id={id} checked={ticked.has(item.doc_type)} disabled={!mayEdit || busy} onCheckedChange={value => setTicked(current => { const next = new Set(current); if (value === true) next.add(item.doc_type); else next.delete(item.doc_type); return next; })} />
        <span className="break-words">{typeLabel(types, item.doc_type, item.label)}</span>
      </label></li>; })}</ul>
      <p className="text-xs text-muted-foreground">White card is required by default.</p>
      {mayEdit ? <Button type="button" className="min-h-11" disabled={!dirty || busy} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</Button> : <p className="text-xs text-muted-foreground">Owners, Administrators and Project Managers can change this.</p>}
    </div>}
  </Panel>;
}

function CompanySheet({ trade, ctx, projectId, types, mayReview, onClose, onChanged }: { trade: ApiTradeCompliance | null; ctx: ComplianceContext; projectId: ApiId; types: readonly ApiComplianceType[]; mayReview: boolean; onClose: () => void; onChanged: () => void }) {
  const orgId = trade ? String(trade.organisation_id) : null;
  const overrides = useLoad(orgId !== null ? () => ctx.api.overrides(projectId, orgId) : null, `overrides:${projectId}:${orgId}`, 'The hiring decisions could not be loaded.');
  const review = useReview(ctx, onChanged);
  return <>
    <Sheet open={trade !== null} onOpenChange={value => { if (!value && !review.busy) onClose(); }}><SheetContent className="w-full overflow-y-auto sm:max-w-xl" data-testid="compliance-company">
      <SheetTitle className="pr-8">{trade?.name || 'Trade company'}</SheetTitle>
      <SheetDescription>Documents this project requires</SheetDescription>
      {trade && <div className="mt-5 space-y-6">
        <CompanyChip trade={trade} />
        <ul className="space-y-3">{(trade.items ?? []).map(item => <li key={item.doc_type} className="space-y-2 rounded-lg border border-border p-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="break-words text-sm font-medium">{typeLabel(types, item.doc_type, item.label)}</span><StateChip state={item.state} daysLeft={item.days_left} /></div>
          {item.expires_at && <p className="text-xs text-muted-foreground">{item.state === 'expired' ? 'Expired' : 'Expires'} {day(item.expires_at)}</p>}
          {item.document_id != null ? <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="min-h-11" aria-label={`View ${typeLabel(types, item.doc_type, item.label)}`} onClick={() => void openFile(ctx.api, item.document_id as ApiId)}>View</Button>
            {mayReview && item.state !== 'ok' && item.state !== 'expiring_soon' && item.state !== 'expired' && <Button type="button" className="min-h-11" disabled={review.busy} aria-label={`Approve ${typeLabel(types, item.doc_type, item.label)}`} onClick={() => review.approve(item.document_id as ApiId)}>Approve</Button>}
            {mayReview && item.state !== 'rejected' && <Button type="button" variant="outline" className="min-h-11" disabled={review.busy} aria-label={`Reject ${typeLabel(types, item.doc_type, item.label)}`} onClick={() => review.reject(item.document_id as ApiId)}>Reject</Button>}
          </div> : <p className="text-xs text-muted-foreground">The trade has not added this document.</p>}
        </li>)}{!(trade.items ?? []).length && <li className="text-sm text-muted-foreground">This project does not require any documents.</li>}</ul>
        <section aria-label="Hiring decisions" className="space-y-3"><h3 className="text-sm font-semibold">Approved to hire anyway</h3>
          {overrides.error ? <Notice>{overrides.error}</Notice> : overrides.data === null ? <PanelSkeleton lines={2} label="Loading hiring decisions" />
            : overrides.data.length ? <ul className="space-y-2">{overrides.data.map((item, index) => <li key={index} className="rounded-lg border border-border bg-surface p-3">
              <p className="break-words text-sm text-foreground">{item.reason || 'No reason recorded'}</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">{[(item.missing ?? []).length ? `Missing: ${(item.missing ?? []).map(docType => typeLabel(types, docType)).join(', ')}` : '', overrideBy(item), formatMoment(item.created_at)].filter(Boolean).join(' · ')}</p>
            </li>)}</ul> : <p className="text-sm text-muted-foreground">No one has approved hiring this company without its documents.</p>}
        </section>
      </div>}
    </SheetContent></Sheet>
    {review.element}
  </>;
}

/** The hire gate: what is missing or expired for a company, with "Approve hiring anyway" for people who may. */
export function ComplianceBlockedSheet({ blocked, projectId, orgId, company, onClose, retry }: { blocked: Blocked | null; projectId: ApiId; orgId: ApiId; company: string; onClose: () => void; retry: () => Promise<unknown> }) {
  const ctx = useCompliance();
  const types = useTypes(ctx);
  const mayApprove = canReview(ctx.role);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (blocked) { setReason(''); setError(null); } }, [blocked]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!mayApprove || busy || reasonIssue(reason)) return;
    setBusy(true); setError(null);
    try { await approveHiringAnyway(ctx.api, projectId, orgId, reason, retry); announce(); onClose(); }
    catch (cause) { if (!quiet(cause)) setError(complianceErrorMessage(cause)); }
    finally { setBusy(false); }
  }
  return <FormSheet open={blocked !== null} locked={busy} onClose={onClose} title={`${company || 'This company'} is not compliant`} helper="Some required documents are missing, expired or not approved." onSubmit={submit}
    footer={mayApprove ? <OverrideActions reason={reason} busy={busy} onCancel={onClose} /> : <Button type="button" size="lg" className="h-12" onClick={onClose}>Close</Button>}>
    {blocked && <BlockedDetails blocked={blocked} types={types} mayApprove={mayApprove} />}
    {mayApprove && <Field label="Reason for hiring anyway" htmlFor="compliance-override-reason" required hint="This is recorded against the company on this project."><NotesField id="compliance-override-reason" label="Reason for hiring anyway" value={reason} limit={1000} placeholder="e.g. Insurer confirmed renewal by phone; certificate due Friday" onChange={value => { setReason(value); setError(null); }} /></Field>}
    {error && <Problem>{error}</Problem>}
  </FormSheet>;
}

/** The number on the Compliance menu item: documents waiting for this builder's review. */
export function useReviewCount(): number {
  const ctx = useCompliance();
  const may = canReview(ctx.role);
  const { data, reload } = useLoad(ctx.ready && may ? () => ctx.api.reviewQueue().then(list => list.length).catch(() => 0) : null, `count:${ctx.ready}:${ctx.live}:${may}`, '');
  useEffect(() => { window.addEventListener(COMPLIANCE_CHANGE_EVENT, reload); return () => window.removeEventListener(COMPLIANCE_CHANGE_EVENT, reload); }, [reload]);
  return may ? data ?? 0 : 0;
}
