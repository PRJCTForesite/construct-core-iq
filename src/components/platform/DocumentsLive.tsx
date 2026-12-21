import { ListSkeleton } from '@/components/app/PageSkeleton';
import { useCallback, useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Download, FileText, Plus, Search, Upload } from 'lucide-react';
import { ChoiceCards, Field, FileDrop, FormActions, FormSheet, MoreDetails, NotesField, PersonPicker, PreviewCard, Section } from '@/components/forms/FormKit';
import { DOCUMENT_TYPE_CARDS, OTHER_DOCUMENT_CATEGORIES, documentCard, guessDocumentCategory, titleFromFileName } from '@/lib/form-kit';
import { announceCreated } from '@/lib/record-highlight';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Choice } from '@/components/app/PermissionControls';
import { ConnectAppsButton } from '@/components/app/ConnectedApps';
import { PageHeading } from '@/components/app/primitives';
import { DOCUMENT_CATEGORIES } from '@/content/platform';
import { API_URL } from '@/lib/api/config';
import { createDocumentsApi, type ApiDocument, type ApiDocumentVersions, type ApiId, type ApiUpgrade } from '@/lib/api/foresiteApi';
import { liveClient, isNoticeError } from '@/lib/services/liveClient';
import { ORGANISATION_CHANGE_EVENT } from '@/lib/services/liveAuth';
import { checkFile, FILE_ACCEPT, formatBytes, formatDay, slotUrl, uploadDocumentFile, uploadErrorMessage, upgradeFromError, versionLabel, versionLine } from '@/lib/services/documentFiles';
import { usePlatform } from './PlatformProvider';
import { LockedVersions, UpgradeCard } from './DocumentParts';

type UploadState = { name: string; percent: number; error: string | null };
const ALL_PROJECTS = 'All projects';
const ALL_CATEGORIES = 'All categories';

/** Opens a fresh five-minute link. The tab is opened during the click so the browser allows it; the link is never kept. */
async function openDownload(ask: () => Promise<{ url: string }>) {
  const tab = window.open('', '_blank');
  try {
    const { url } = await ask();
    const address = slotUrl(url, API_URL ?? '');
    if (tab) { tab.opener = null; tab.location.href = address; } else window.location.assign(address);
  } catch (error) { tab?.close(); throw error; }
}

function UploadProgress({ state }: { state: UploadState | null }) {
  if (!state) return null;
  return state.error
    ? <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{state.error}</p>
    : <div role="status" className="space-y-1.5 text-sm text-muted-foreground"><p>Uploading {state.name}… {state.percent}%</p><Progress value={state.percent} aria-label="Upload progress" /></div>;
}

/** The real Documents screen: files, versions and downloads from the Foresite server. */
export function DocumentsLive({ projectId }: { projectId?: ApiId }) {
  const store = usePlatform();
  const canUpload = store.can('Documents', 'Create');
  const projects = store.records.flatMap(record => (record.kind === 'Project' && record.remote ? [{ id: String(record.remote.id), name: record.title }] : []));
  const projectName = (id: ApiId) => projects.find(project => project.id === String(id))?.name ?? `Project ${id}`;
  const [docs, setDocs] = useState<ApiDocument[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [project, setProject] = useState(ALL_PROJECTS);
  const [category, setCategory] = useState(ALL_CATEGORIES);
  const [openId, setOpenId] = useState<string | null>(null);
  const [versions, setVersions] = useState<ApiDocumentVersions | null>(null);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [upgrade, setUpgrade] = useState<ApiUpgrade | null>(null);
  const [dragging, setDragging] = useState(false);
  // New document form
  const [newFile, setNewFile] = useState<File | null>(null);
  const [form, setForm] = useState({ title: '', project: '', category: 'Correspondence', label: '', note: '' });
  const [newUpload, setNewUpload] = useState<UploadState | null>(null);
  const [madeId, setMadeId] = useState<ApiId | null>(null);
  // New revision form (inside the open document)
  const [revFile, setRevFile] = useState<File | null>(null);
  const [rev, setRev] = useState({ label: '', note: '' });
  const [revUpload, setRevUpload] = useState<UploadState | null>(null);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    const api = createDocumentsApi(liveClient());
    (projectId === undefined ? api.list() : api.listForProject(projectId)).then(list => { setDocs(list); setLoadError(null); }, cause => { if (!isNoticeError(cause)) setLoadError(cause instanceof Error ? cause.message : 'Documents could not be loaded.'); setDocs(current => current ?? []); });
  }, [projectId]);
  useEffect(refresh, [refresh]);
  useEffect(() => { window.addEventListener(ORGANISATION_CHANGE_EVENT, refresh); return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, refresh); }, [refresh]);

  const open = docs?.find(doc => String(doc.document_id) === openId) ?? null;
  const loadVersions = useCallback((id: ApiId) => {
    createDocumentsApi(liveClient()).versions(id).then(reply => { setVersions(reply); setVersionsError(null); }, cause => setVersionsError(cause instanceof Error ? cause.message : 'Versions could not be loaded.'));
  }, []);
  function openDocument(doc: ApiDocument) {
    setOpenId(String(doc.document_id)); setVersions(null); setVersionsError(null); setUpgrade(null); setRevFile(null); setRev({ label: '', note: '' }); setRevUpload(null);
    loadVersions(doc.document_id);
  }
  /** Re-reads one document after an upload so the list and the open panel show the new version. */
  async function refreshDocument(id: ApiId) {
    try { const fresh = await createDocumentsApi(liveClient()).get(id); setDocs(current => { const list = current ?? []; return list.some(doc => String(doc.document_id) === String(id)) ? list.map(doc => (String(doc.document_id) === String(id) ? fresh : doc)) : [fresh, ...list]; }); }
    catch { refresh(); }
  }

  function chooseNewFile(file: File | undefined) {
    if (!file) return;
    const problem = checkFile(file);
    setNewFile(file); setMadeId(null);
    setForm({ title: file.name.replace(/\.[^.]+$/, ''), project: projectId !== undefined ? String(projectId) : project !== ALL_PROJECTS ? projects.find(item => item.name === project)?.id ?? '' : projects.length === 1 ? projects[0]?.id ?? '' : '', category: category !== ALL_CATEGORIES ? category : guessDocumentCategory(file.name, file.type), label: '', note: '' });
    setNewUpload(problem ? { name: file.name, percent: 0, error: problem } : null);
  }
  const [newTried, setNewTried] = useState(false);
  const [newMore, setNewMore] = useState(false);
  function closeNew() { setNewFile(null); setNewUpload(null); setMadeId(null); setNewTried(false); }
  /** Swapping the file inside the form keeps what the person already typed. */
  function replaceNewFile(file: File) { const problem = checkFile(file); setNewFile(file); setMadeId(null); setForm(current => ({ ...current, title: current.title.trim() ? current.title : titleFromFileName(file.name) })); setNewUpload(problem ? { name: file.name, percent: 0, error: problem } : null); }
  function chooseRevision(file: File | undefined) {
    if (!file) return;
    const problem = checkFile(file);
    setRevFile(file); setRevUpload(problem ? { name: file.name, percent: 0, error: problem } : null);
  }
  function drop(event: DragEvent) {
    event.preventDefault(); setDragging(false);
    if (canUpload) chooseNewFile(event.dataTransfer.files[0]);
  }

  async function submitNew(event: FormEvent) {
    event.preventDefault();
    if (!newFile || busy) return;
    // Say what is missing next to the field instead of a button that does nothing.
    if (!form.project || !form.title.trim() || checkFile(newFile)) { setNewTried(true); return; }
    setBusy(true); setNewUpload({ name: newFile.name, percent: 0, error: null });
    const api = createDocumentsApi(liveClient());
    let id = madeId;
    try {
      // The document is created once; a retry after a failed upload reuses it instead of making a duplicate.
      if (id === null) { const made = await api.create({ project_id: Number(form.project), title: form.title.trim(), category: form.category }); id = made.document_id; setMadeId(id); }
      const version = await uploadDocumentFile(api, API_URL ?? '', id, newFile, { revisionLabel: form.label, note: form.note, onProgress: percent => setNewUpload({ name: newFile.name, percent, error: null }) });
      toast.success(`Uploaded as version ${version.version_number}`);
      setNewFile(null); setNewUpload(null); setMadeId(null); setNewTried(false);
      announceCreated('Document', form.title.trim());
      await refreshDocument(id);
    } catch (error) {
      if (upgradeFromError(error)) setUpgrade(upgradeFromError(error));
      setNewUpload({ name: newFile.name, percent: 0, error: uploadErrorMessage(error) });
      if (id !== null) void refreshDocument(id);
    } finally { setBusy(false); }
  }
  async function submitRevision(event: FormEvent) {
    event.preventDefault();
    if (!open || !revFile || busy || checkFile(revFile)) return;
    setBusy(true); setRevUpload({ name: revFile.name, percent: 0, error: null });
    try {
      const version = await uploadDocumentFile(createDocumentsApi(liveClient()), API_URL ?? '', open.document_id, revFile, { revisionLabel: rev.label, note: rev.note, onProgress: percent => setRevUpload({ name: revFile.name, percent, error: null }) });
      toast.success(`Uploaded as version ${version.version_number}`);
      setRevFile(null); setRev({ label: '', note: '' }); setRevUpload(null);
      await refreshDocument(open.document_id); loadVersions(open.document_id);
    } catch (error) { setRevUpload({ name: revFile.name, percent: 0, error: uploadErrorMessage(error) }); }
    finally { setBusy(false); }
  }
  async function download(doc: ApiDocument, version?: number) {
    const api = createDocumentsApi(liveClient());
    try { await openDownload(() => (version === undefined ? api.download(doc.document_id) : api.downloadVersion(doc.document_id, version))); }
    catch (error) {
      const locked = upgradeFromError(error);
      if (locked) { setUpgrade(locked); if (openId !== String(doc.document_id)) openDocument(doc); setUpgrade(locked); }
      else if (!isNoticeError(error)) toast.error(error instanceof Error ? error.message : 'The file could not be downloaded.');
    }
  }

  const term = search.trim().toLowerCase();
  const rows = (docs ?? []).filter(doc => (!term || `${doc.title} ${doc.category ?? ''} ${doc.current_version?.original_filename ?? ''} ${doc.tags ?? ''}`.toLowerCase().includes(term)) && (project === ALL_PROJECTS || projectName(doc.project_id) === project) && (category === ALL_CATEGORIES || doc.category === category));
  const uploadButton = canUpload && <Button size="sm" onClick={() => picker.current?.click()}><Plus /> Upload</Button>;
  const hiddenPicker = <input ref={picker} type="file" accept={FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-label="Choose a file to upload" onChange={event => { chooseNewFile(event.target.files?.[0]); event.target.value = ''; }} />;
  const newProblem = newFile ? checkFile(newFile) : null;

  return <div className="space-y-6">
    {projectId === undefined ? <PageHeading title="Documents" meta="Project files, revisions and approvals" actions={<><ConnectAppsButton category="Documents" />{uploadButton}</>} /> : uploadButton && <div className="flex justify-end">{uploadButton}</div>}
    {hiddenPicker}
    {!store.can('Documents') ? <p className="border-y border-border py-12">Documents · Access Restricted</p> : <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-56"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search documents" placeholder="Search documents…" value={search} onChange={event => setSearch(event.target.value)} className="pl-9" /></div>
        {projectId === undefined && <div className="w-48"><Choice label="Filter project" value={project} options={[ALL_PROJECTS, ...projects.map(item => item.name)]} onChange={setProject} /></div>}
        <div className="w-48"><Choice label="Document category" value={category} options={[ALL_CATEGORIES, ...DOCUMENT_CATEGORIES]} onChange={setCategory} /></div>
      </div>
      {projectId === undefined && <div className="flex flex-wrap gap-2">{DOCUMENT_CATEGORIES.map(item => <Button key={item} size="sm" variant={category === item ? 'default' : 'outline'} onClick={() => setCategory(category === item ? ALL_CATEGORIES : item)}><FileText />{item}</Button>)}</div>}
      {loadError && <p role="alert" className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">{loadError}</p>}
      <div data-testid="document-list" onDragOver={event => { if (canUpload) { event.preventDefault(); setDragging(true); } }} onDragLeave={() => setDragging(false)} onDrop={drop} className={`rounded-lg border bg-card transition-colors ${dragging ? 'border-azure bg-azure/5' : 'border-border'}`}>
        {docs === null ? <ListSkeleton rows={5} label="Loading documents" /> : !rows.length ? <p className="p-8 text-center text-sm text-muted-foreground">{docs.length ? 'No matching documents' : canUpload ? 'No documents yet. Drop a file here or choose Upload.' : 'No documents have been shared here yet.'}</p> : <ul className="divide-y divide-border">{rows.map(doc => {
          const version = doc.current_version ?? null;
          return <li key={String(doc.document_id)} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
            <FileText aria-hidden="true" className="h-6 w-6 shrink-0 text-azure" />
            <button type="button" aria-label={`Open ${doc.title}`} onClick={() => openDocument(doc)} className="min-w-0 rounded text-left outline-none hover:text-azure focus-visible:ring-2 focus-visible:ring-ring">
              <span className="block truncate text-sm font-medium">{doc.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{[doc.category, projectId === undefined ? projectName(doc.project_id) : null].filter(Boolean).join(' · ')}</span>
              <span className="block break-words text-xs text-muted-foreground">{version ? versionLine(version) : 'No file yet'}</span>
            </button>
            <span className="col-span-2 flex flex-wrap gap-2 sm:col-span-1">
              {version ? <Button size="sm" variant="outline" aria-label={`Download ${doc.title}`} onClick={() => void download(doc)}><Download /> Download</Button> : canUpload && <Button size="sm" variant="outline" aria-label={`Upload file for ${doc.title}`} onClick={() => openDocument(doc)}><Upload /> Upload file</Button>}
            </span>
          </li>;
        })}</ul>}
        {canUpload && docs !== null && rows.length > 0 && <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">Drag a file onto this list to add a new document.</p>}
      </div>
    </>}

    <FormSheet open={newFile !== null} locked={busy} onClose={closeNew} title="New document" helper="Check the details we filled in from the file, then upload." onSubmit={submitNew}
      preview={<PreviewCard><div className="overflow-hidden rounded-lg border border-border bg-card"><span className="flex aspect-[5/2] items-center justify-center border-b border-border bg-surface"><FileText className="h-10 w-10 text-azure" /></span><div className="p-3"><span className={`block break-words text-sm font-semibold ${form.title.trim() ? '' : 'text-muted-foreground'}`}>{form.title.trim() || 'Document title'}</span><span className="mt-1 block text-xs text-muted-foreground">{form.category} · {form.label.trim() || 'Version 1'}</span><span className="mt-1 block text-xs text-muted-foreground">{form.project ? projectName(form.project) : 'No project chosen'}{newFile ? ` · ${formatBytes(newFile.size)}` : ''}</span></div></div></PreviewCard>}
      footer={<FormActions onCancel={closeNew} busy={busy} busyLabel="Uploading…" label={newUpload?.error && !newProblem ? 'Try again' : 'Upload document'} />}>
      <Field label="File" hint="Choose, drop or photograph the file."><FileDrop file={newFile ? { name: newFile.name, detail: formatBytes(newFile.size) } : null} onFile={file => { if (file) replaceNewFile(file); }} problem={newProblem} /></Field>
      <Section title="The essentials">
        <Field label="Document title" htmlFor="new-document-title" required hint="Name the document so it is easy to find." error={newTried && !form.title.trim() ? 'Give the document a title.' : null}><Input id="new-document-title" className="h-11 text-base" maxLength={160} value={form.title} onChange={event => setForm({ ...form, title: event.target.value })} /></Field>
        <Field label="Document type" hint="Choose the kind of document.">
          <ChoiceCards label="Document type" value={documentCard(form.category)} columns="grid-cols-2 sm:grid-cols-5" options={DOCUMENT_TYPE_CARDS.map(card => ({ value: card.label, label: card.label }))} onChange={value => { const card = DOCUMENT_TYPE_CARDS.find(item => item.label === value); if (card) setForm({ ...form, category: card.category }); }} />
          {documentCard(form.category) === 'Other' && <ChoiceCards label="Other document type" variant="segmented" value={form.category} options={OTHER_DOCUMENT_CATEGORIES.map(value => ({ value, label: value }))} onChange={value => setForm({ ...form, category: value })} />}
        </Field>
        {projectId === undefined && <Field label="Project" required hint="Choose the project this document belongs to." error={newTried && !form.project ? projects.length ? 'Choose which project this document belongs to.' : 'Create a project first, then add its documents.' : null}>
          {projects.length <= 6 ? <ChoiceCards label="Project" variant="segmented" value={form.project} options={projects.map(item => ({ value: item.id, label: item.name }))} onChange={value => setForm({ ...form, project: value })} />
            : <PersonPicker label="Project" value={form.project ? projectName(form.project) : ''} none={null} addLabel={null} search="Search projects" entries={projects.map(item => ({ name: item.name }))} onChange={name => setForm({ ...form, project: projects.find(item => item.name === name)?.id ?? '' })} />}
          {!projects.length && !newTried && <p className="text-sm text-muted-foreground">Create a project first, then add its documents.</p>}
        </Field>}
        <Field label="Revision label" htmlFor="new-document-revision" hint="Enter the revision printed on the document, such as Rev A."><Input id="new-document-revision" className="h-11 text-base" value={form.label} maxLength={60} placeholder="Rev A" onChange={event => setForm({ ...form, label: event.target.value })} /></Field>
      </Section>
      <MoreDetails open={newMore} onOpenChange={setNewMore}><Field label="Note" htmlFor="new-document-note" hint="Say what this version is for."><NotesField id="new-document-note" label="Note" value={form.note} limit={2000} placeholder="What this version is for" onChange={value => setForm({ ...form, note: value })} /></Field></MoreDetails>
      <UploadProgress state={newUpload} />
      {upgrade && newUpload?.error && <UpgradeCard upgrade={upgrade} />}
    </FormSheet>

    <Sheet open={open !== null} onOpenChange={value => { if (!value && !busy) setOpenId(null); }}><SheetContent className="w-full overflow-y-auto sm:max-w-xl">{open && <>
      <SheetTitle className="pr-8">{open.title}</SheetTitle>
      <SheetDescription>{[open.category, projectName(open.project_id), open.status].filter(Boolean).join(' · ')}</SheetDescription>
      <div className="mt-6 space-y-6">
        <section aria-label="Current file" className="space-y-3 rounded-lg border border-border bg-surface p-4">
          <h3 className="text-sm font-semibold">Current file</h3>
          {open.current_version ? <><p className="break-words text-sm text-muted-foreground">{versionLine(open.current_version)}</p>{open.current_version.note && <p className="text-sm text-muted-foreground">{open.current_version.note}</p>}<Button size="sm" onClick={() => void download(open)}><Download /> Download</Button></> : <p className="text-sm text-muted-foreground">No file yet</p>}
        </section>
        {open.notes && <p className="text-sm text-muted-foreground">{open.notes}</p>}
        {canUpload && <form onSubmit={submitRevision} aria-label={open.current_version ? 'Upload new revision' : 'Upload file'} className="space-y-3 rounded-lg border border-border p-4">
          <h3 className="text-sm font-semibold">{open.current_version ? 'Upload new revision' : 'Upload file'}</h3>
          <label className="grid gap-2 text-sm">File<Input type="file" accept={FILE_ACCEPT} key={revFile ? 'chosen' : 'empty'} onChange={event => chooseRevision(event.target.files?.[0])} /></label>
          {revFile && <p className="break-words text-xs text-muted-foreground">{revFile.name} · {formatBytes(revFile.size)}</p>}
          <label className="grid gap-2 text-sm">Revision label (optional)<Input value={rev.label} maxLength={60} placeholder="Rev B" onChange={event => setRev({ ...rev, label: event.target.value })} /></label>
          <label className="grid gap-2 text-sm">Note (optional)<Textarea value={rev.note} maxLength={2000} rows={2} onChange={event => setRev({ ...rev, note: event.target.value })} /></label>
          <UploadProgress state={revUpload} />
          <Button type="submit" size="sm" disabled={busy || !revFile || Boolean(revFile && checkFile(revFile))}>{busy ? 'Uploading…' : revUpload?.error && revFile && !checkFile(revFile) ? 'Try again' : open.current_version ? 'Upload new revision' : 'Upload file'}</Button>
        </form>}
        <section aria-label="Versions" className="space-y-3">
          <h3 className="text-sm font-semibold">Versions</h3>
          {versionsError ? <p role="alert" className="text-sm text-muted-foreground">{versionsError}</p> : !versions ? <ListSkeleton rows={2} label="Loading versions" /> : !versions.versions.length ? <p className="text-sm text-muted-foreground">No versions yet.</p> : <ul className="divide-y divide-border rounded-lg border border-border">{versions.versions.map(version => <li key={version.version_number} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-3">
            <span className="min-w-0"><span className="block text-sm font-medium">{versionLabel(version)}</span><span className="block break-words text-xs text-muted-foreground">{[version.original_filename, formatBytes(version.size_bytes), formatDay(version.uploaded_at)].filter(Boolean).join(' · ')}</span>{version.note && <span className="block text-xs text-muted-foreground">{version.note}</span>}</span>
            <Button size="sm" variant="outline" aria-label={`Download ${versionLabel(version)}`} onClick={() => void download(open, version.version_number)}><Download /> Download</Button>
          </li>)}</ul>}
          {versions && <LockedVersions hidden={versions.older_versions_hidden} upgrade={versions.upgrade} />}
          {upgrade && !(versions && (versions.older_versions_hidden ?? 0) > 0) && <UpgradeCard upgrade={upgrade} />}
        </section>
      </div>
    </>}</SheetContent></Sheet>
  </div>;
}
