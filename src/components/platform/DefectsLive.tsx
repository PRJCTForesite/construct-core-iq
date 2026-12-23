/** The real Defects screens: list, summary, detail, sign-off, photos and the create/edit form, from the Foresite server. */
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ImagePlus, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useLiveSession } from '@/components/access/OrganisationSwitcher';
import { ListSkeleton, PanelSkeleton } from '@/components/app/PageSkeleton';
import { Choice } from '@/components/app/PermissionControls';
import { PageHeading } from '@/components/app/primitives';
import { handleDashboardAuthError } from '@/components/app/useDashboardLive';
import { ChoiceCards, DateField, Field, FormActions, FormSheet, MoreDetails, NotesField, PersonPicker, Section } from '@/components/forms/FormKit';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { ApiError } from '@/lib/api/apiClient';
import { API_URL } from '@/lib/api/config';
import { createDefectsApi, type ApiDefect, type ApiDefectEvent, type ApiDefectPhoto, type ApiDefectSummary, type ApiId } from '@/lib/api/foresiteApi';
import { formatAuDate } from '@/lib/form-kit';
import { slotUrl } from '@/lib/services/documentFiles';
import { can, checkPhoto, companiesFromApi, createBody, defectErrorMessage, defectFormIssues, defectViewer, DEFECT_PRIORITIES, emptyDefectForm, formatMoment, formFromDefect, locationLine, matchesSummary, MIN_REASON, overdueFirst, portalDefect, PHOTO_ACCEPT, PRIORITY_CHIP, sendBackIssue, STATUS_FILTERS, tradeCompanies, updateBody, uploadDefectPhoto, type DefectForm, type DefectViewer, type ProjectCompany, type SummaryKey } from '@/lib/services/defects';
import { activeMembership, ORGANISATION_CHANGE_EVENT } from '@/lib/services/liveAuth';
import { isNoticeError, liveClient } from '@/lib/services/liveClient';
import { createProjectTeamApi } from '@/lib/services/projectTeam';
import { DefectActions, DefectRow, HistoryTimeline, MarkFixedActions, OverdueTag, PhotoPicker, PriorityChip, SignOffPanel, StatusChip, SummaryBoxes } from './DefectParts';
import { usePlatform } from './PlatformProvider';
import { ComplianceBlockedSheet } from './Compliance';
import { blockedFromError, type Blocked } from '@/lib/services/compliance';

export type DefectFilters = { project: string; status: string; mine: boolean; box: SummaryKey | null; open: string | null };
export const NO_DEFECT_FILTERS: DefectFilters = { project: '', status: '', mine: false, box: null, open: null };
/** Where the list is shown. The portals and My Workspace reuse the same list, detail panel and forms without the page's own filters. */
export type DefectPlace = 'workspace' | 'trade' | 'client';
type ProjectChoice = { id: string; name: string };
const ALL_PROJECTS = 'All projects';
const api = () => createDefectsApi(liveClient());
/** Sign-in and organisation problems leave the page; subscription cards are shown by the app shell. True when nothing more should be said. */
const quiet = (error: unknown) => handleDashboardAuthError(error) || isNoticeError(error);
const notBuilt = (error: unknown) => error instanceof ApiError && (error.status === 404 || error.status === 501);

function useProjects(): ProjectChoice[] {
  const { records } = usePlatform();
  return useMemo(() => records.flatMap(record => (record.kind === 'Project' && record.remote ? [{ id: String(record.remote.id), name: record.title }] : [])), [records]);
}
/** The companies on each project, asked for once per project and kept only while the page is open. */
function useCompanies(projectIds: readonly string[]) {
  const [companies, setCompanies] = useState<Record<string, ProjectCompany[]>>({});
  const asked = useRef(new Set<string>());
  const key = projectIds.join(',');
  useEffect(() => {
    for (const id of key ? key.split(',') : []) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      api().projectOrganisations(id).then(reply => setCompanies(current => ({ ...current, [id]: companiesFromApi(reply) })), () => setCompanies(current => ({ ...current, [id]: [] })));
    }
  }, [key]);
  useEffect(() => { const reset = () => { asked.current.clear(); setCompanies({}); }; window.addEventListener(ORGANISATION_CHANGE_EVENT, reset); return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, reset); }, []);
  return companies;
}
const companyName = (companies: Record<string, ProjectCompany[]>, defect: Pick<ApiDefect, 'project_id' | 'assigned_org_id'>) => defect.assigned_org_id == null ? 'Not assigned' : companies[String(defect.project_id)]?.find(company => company.id === String(defect.assigned_org_id))?.name ?? 'Assigned company';

export function DefectsLive({ projectId, filters, onFilters, place, compact = place === 'workspace' }: { projectId?: ApiId; filters: DefectFilters; onFilters: (next: DefectFilters) => void; place?: DefectPlace; compact?: boolean }) {
  const session = useLiveSession();
  const role: DefectViewer = defectViewer(session ? activeMembership(session)?.role ?? session.me.role : null);
  // A portal always behaves as its own kind of visitor: a trade never creates, a client never assigns.
  const viewer: DefectViewer = place === 'trade' || place === 'client' ? place : role;
  const onlyMine = place === 'workspace' || filters.mine;
  const projects = useProjects();
  const scope = projectId !== undefined ? String(projectId) : filters.project;
  const [defects, setDefects] = useState<ApiDefect[] | null>(null);
  const [summary, setSummary] = useState<ApiDefectSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ApiDefect | null>(null);
  const run = useRef(0);
  const [saves, setSaves] = useState(0);

  const refresh = useCallback(() => {
    const mine = ++run.current;
    api().list({ projectId: scope || undefined, status: filters.status || undefined, assignedToMe: onlyMine }).then(
      list => { if (mine === run.current) { setDefects(list); setNotice(null); } },
      error => { if (mine !== run.current) return; setDefects(current => current ?? []); if (!quiet(error)) setNotice(notBuilt(error) ? 'Defects are not available from the server yet. They will appear here once they are.' : defectErrorMessage(error, 'Defects could not be loaded.')); });
    if (!compact) api().summary(scope || undefined).then(reply => { if (mine === run.current) setSummary(reply); }, () => { if (mine === run.current) setSummary(null); });
  }, [scope, filters.status, onlyMine, compact]);
  useEffect(refresh, [refresh]);
  useEffect(() => { window.addEventListener(ORGANISATION_CHANGE_EVENT, refresh); return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, refresh); }, [refresh]);

  const projectName = (id: ApiId) => projects.find(project => project.id === String(id))?.name ?? `Project ${id}`;
  const matching = (defects ?? []).filter(defect => !filters.box || matchesSummary(defect, filters.box));
  const rows = compact ? overdueFirst(matching) : matching;
  const groups = [...new Set(rows.map(defect => String(defect.project_id)))];
  const companies = useCompanies(useMemo(() => [...new Set((defects ?? []).filter(defect => defect.assigned_org_id != null).map(defect => String(defect.project_id)))].sort(), [defects]));
  const canCreate = viewer !== 'trade' && !compact;
  const newButton = canCreate && <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus /> New defect</Button>;
  const open = (defect: ApiDefect) => onFilters({ ...filters, open: String(defect.defect_id) });

  const clearBox = filters.box && <Button type="button" variant="ghost" onClick={() => onFilters({ ...filters, box: null })}>Clear summary filter</Button>;
  const empty = place ? (filters.box ? 'No defects match this filter.' : 'No defects') : defects?.length || filters.status || filters.mine || filters.project ? 'No defects match these filters.' : canCreate ? 'No defects yet. Choose New defect to report the first one.' : 'No defects have been assigned to you yet.';
  return <div className={compact ? 'space-y-3' : 'space-y-6'}>
    {projectId === undefined && !place ? <PageHeading title="Defects" meta={summary ? `${summary.open_total} open · across your projects` : 'Across your projects'} actions={newButton || undefined} /> : newButton && <div className="flex justify-end">{newButton}</div>}
    {!compact && <SummaryBoxes summary={summary} active={filters.box} onPick={key => onFilters({ ...filters, box: filters.box === key ? null : key })} />}
    {place ? clearBox && <div>{clearBox}</div> : <div className="flex flex-wrap items-center gap-3">
      {projectId === undefined && <div className="w-48"><Choice label="Filter project" value={projects.find(project => project.id === filters.project)?.name ?? ALL_PROJECTS} options={[ALL_PROJECTS, ...projects.map(project => project.name)]} onChange={name => onFilters({ ...filters, project: projects.find(project => project.name === name)?.id ?? '' })} /></div>}
      <div className="w-48"><Choice label="Defect status" value={STATUS_FILTERS.find(item => item.value === filters.status)?.label ?? 'All statuses'} options={STATUS_FILTERS.map(item => item.label)} onChange={label => onFilters({ ...filters, status: STATUS_FILTERS.find(item => item.label === label)?.value ?? '' })} /></div>
      <Button type="button" variant={filters.mine ? 'default' : 'outline'} aria-pressed={filters.mine} onClick={() => onFilters({ ...filters, mine: !filters.mine })}>Assigned to me</Button>
      {clearBox}
    </div>}
    {notice && <p role={place ? 'alert' : 'status'} className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">{notice}</p>}
    {defects === null ? <div className={compact ? '' : 'rounded-lg border border-border bg-card'}><ListSkeleton rows={compact ? 3 : 4} label="Loading defects" /></div>
      : !rows.length ? !notice && <p className={compact ? 'py-4 text-sm text-muted-foreground' : 'rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground'}>{empty}</p>
      : compact ? <ul className="-mx-4 divide-y divide-border" data-testid="defect-short-list">{rows.map(defect => <DefectRow key={String(defect.defect_id)} defect={defect} company={projectName(defect.project_id)} onOpen={() => open(defect)} />)}</ul>
      : groups.map(id => { const list = rows.filter(defect => String(defect.project_id) === id); return <details key={id} open className="rounded-xl border border-border bg-card" data-testid="defect-group">
        <summary className="cursor-pointer px-4 py-3 font-semibold">{projectName(id)} · {list.length}</summary>
        <ul className="divide-y divide-border border-t border-border">{list.map(defect => <DefectRow key={String(defect.defect_id)} defect={defect} company={companyName(companies, defect)} onOpen={() => open(defect)} />)}</ul>
      </details>; })}

    <DefectDetail id={filters.open} saves={saves} portal={place === 'trade' || place === 'client'} initial={defects?.find(defect => String(defect.defect_id) === filters.open) ?? null} projectName={projectName}
      onClose={() => onFilters({ ...filters, open: null })} onChanged={refresh} onEdit={defect => { setEditing(defect); setFormOpen(true); }} />
    <DefectFormSheet open={formOpen} editing={editing} projects={projects} viewer={viewer} defaultProject={scope || (projects.length === 1 ? projects[0]?.id ?? '' : '')} lockProject={projectId !== undefined}
      onClose={() => setFormOpen(false)} onSaved={defect => { setFormOpen(false); setSaves(count => count + 1); refresh(); onFilters({ ...filters, open: String(defect.defect_id) }); }} />
  </div>;
}

/** A version for places without their own address filters, such as a project's Defects tab. */
export function DefectsEmbedded({ place, projectId, compact }: { place: DefectPlace; projectId?: ApiId; compact?: boolean }) {
  const [filters, setFilters] = useState<DefectFilters>(NO_DEFECT_FILTERS);
  return <DefectsLive place={place} filters={filters} onFilters={setFilters} {...(projectId !== undefined ? { projectId } : {})} {...(compact !== undefined ? { compact } : {})} />;
}
export function DefectsLivePanel({ projectId }: { projectId: ApiId }) {
  const [filters, setFilters] = useState<DefectFilters>(NO_DEFECT_FILTERS);
  return <DefectsLive projectId={projectId} filters={filters} onFilters={setFilters} />;
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="break-words text-sm text-foreground">{children}</dd></div>;
}

function PhotoGroup({ title, photos, empty, onEnlarge, action }: { title: string; photos: readonly ApiDefectPhoto[]; empty: string; onEnlarge: (photo: ApiDefectPhoto) => void; action?: React.ReactNode }) {
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2"><h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title} · {photos.length}</h4>{action}</div>
    {photos.length ? <ul className="grid grid-cols-3 gap-2">{photos.map(photo => <li key={String(photo.photo_id)}>
      <button type="button" aria-label={`Enlarge ${photo.filename}`} onClick={() => onEnlarge(photo)} className="relative block aspect-square w-full cursor-pointer overflow-hidden rounded-lg border border-border bg-surface outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="absolute inset-0 grid place-items-center p-1 text-center text-[0.6875rem] text-muted-foreground"><span className="line-clamp-3 break-all">{photo.filename}</span></span>
        <img src={slotUrl(photo.url, API_URL ?? '')} alt={photo.filename} loading="lazy" width={240} height={240} className="relative h-full w-full object-cover" onError={event => { event.currentTarget.style.display = 'none'; }} />
      </button>
    </li>)}</ul> : <p className="text-sm text-muted-foreground">{empty}</p>}
  </div>;
}

type UploadState = { name: string; percent: number } | null;
function UploadLine({ state }: { state: UploadState }) {
  return state ? <div role="status" className="space-y-1.5 text-sm text-muted-foreground"><p>Uploading {state.name}… {state.percent}%</p><Progress value={state.percent} aria-label="Upload progress" /></div> : null;
}

function DefectDetail({ id, saves, portal = false, initial, projectName, onClose, onChanged, onEdit }: { id: string | null; saves: number; portal?: boolean; initial: ApiDefect | null; projectName: (id: ApiId) => string; onClose: () => void; onChanged: () => void; onEdit: (defect: ApiDefect) => void }) {
  const [defect, setDefect] = useState<ApiDefect | null>(null);
  const [events, setEvents] = useState<ApiDefectEvent[] | null>(null);
  const [photos, setPhotos] = useState<ApiDefectPhoto[] | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [enlarged, setEnlarged] = useState<{ name: string; url: string | null } | null>(null);
  const [fixing, setFixing] = useState(false);
  const [fix, setFix] = useState<{ description: string; photos: File[] }>({ description: '', photos: [] });
  const [fixError, setFixError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>(null);
  const sent = useRef(new Set<File>());
  const [sendingBack, setSendingBack] = useState(false);
  const [reason, setReason] = useState('');
  const [backError, setBackError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const addPhoto = useRef<HTMLInputElement>(null);

  const loadParts = useCallback((defectId: string) => {
    api().history(defectId).then(setEvents, () => setEvents([]));
    api().photos(defectId).then(setPhotos, () => setPhotos([]));
  }, []);
  const load = useCallback((defectId: string) => {
    api().get(defectId).then(fresh => { setDefect(fresh); setError(null); }, cause => { if (!quiet(cause)) setError(defectErrorMessage(cause, 'This defect could not be loaded.')); });
    loadParts(defectId);
  }, [loadParts]);
  useEffect(() => {
    setDefect(initial); setEvents(null); setPhotos(null); setError(null); setFixing(false); setSendingBack(false); setConfirmDelete(false);
    if (id) load(id);
    // `initial` only seeds the panel; the fresh copy from the server replaces it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, load]);
  // An edit saved from the form shows straight away in the open panel.
  useEffect(() => { if (saves && id) load(id); }, [saves]); // eslint-disable-line react-hooks/exhaustive-deps
  const projectId = defect ? String(defect.project_id) : '';
  const companies = useCompanies(useMemo(() => (projectId ? [projectId] : []), [projectId]));
  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    createProjectTeamApi(liveClient()).team(projectId).then(team => { if (!cancelled) setNames(Object.fromEntries(team.map(member => [member.userId, member.name]))); }, () => { if (!cancelled) setNames({}); });
    return () => { cancelled = true; };
  }, [projectId]);
  const nameOf = (userId: ApiId) => names[String(userId)];

  /** Runs one change, then shows the server's fresh copy everywhere. */
  async function change(work: () => Promise<unknown>, done: string) {
    if (!id || busy) return false;
    setBusy(true);
    try { await work(); toast.success(done); load(id); onChanged(); return true; }
    catch (cause) { if (!quiet(cause)) throw cause; return false; }
    finally { setBusy(false); }
  }
  const report = (cause: unknown) => toast.error(defectErrorMessage(cause));
  /** A fresh five-minute link is asked for each time a photo is opened; it is never kept. */
  async function enlarge(photo: ApiDefectPhoto) {
    if (!id) return;
    setEnlarged({ name: photo.filename, url: null });
    try { const fresh = (await api().photos(id)).find(item => String(item.photo_id) === String(photo.photo_id)); setEnlarged(fresh ? { name: fresh.filename, url: slotUrl(fresh.url, API_URL ?? '') } : null); if (!fresh) toast.error('That photo is no longer available.'); }
    catch (cause) { setEnlarged(null); if (!quiet(cause)) report(cause); }
  }
  async function addReportPhotos(list: FileList | null) {
    if (!id || !list?.length || busy) return;
    setBusy(true);
    try { for (const file of Array.from(list)) { await uploadDefectPhoto(api(), API_URL ?? '', id, file, 'report', { onProgress: percent => setUpload({ name: file.name, percent }) }); } toast.success('Photo added'); }
    catch (cause) { if (!quiet(cause)) report(cause); }
    finally { setUpload(null); setBusy(false); load(id); onChanged(); }
  }
  async function submitFix(event: FormEvent) {
    event.preventDefault();
    if (!id || busy || !fix.description.trim() || !fix.photos.length) return;
    const problem = fix.photos.map(checkPhoto).find(Boolean);
    if (problem) { setFixError(problem); return; }
    setBusy(true); setFixError(null);
    try {
      // Photos go first: the server will not accept "fixed" without one. A retry skips photos already sent.
      for (const photo of fix.photos) { if (sent.current.has(photo)) continue; await uploadDefectPhoto(api(), API_URL ?? '', id, photo, 'fix', { onProgress: percent => setUpload({ name: photo.name, percent }) }); sent.current.add(photo); }
      setUpload(null);
      await api().markFixed(id, fix.description.trim());
      toast.success('Marked as fixed'); setFixing(false); setFix({ description: '', photos: [] }); sent.current.clear(); load(id); onChanged();
    } catch (cause) { if (!quiet(cause)) setFixError(defectErrorMessage(cause, 'The fix could not be saved. Please try again.')); }
    finally { setUpload(null); setBusy(false); }
  }
  async function submitBack(event: FormEvent) {
    event.preventDefault();
    if (!id || sendBackIssue(reason)) { setBackError(sendBackIssue(reason)); return; }
    try { if (await change(() => api().sendBack(id, reason.trim()), 'Sent back to the trade')) { setSendingBack(false); setReason(''); setBackError(null); } }
    catch (cause) { setBackError(defectErrorMessage(cause)); }
  }

  const closed = defect?.status === 'closed';
  const reportPhotos = (photos ?? []).filter(photo => photo.kind !== 'fix'), fixPhotos = (photos ?? []).filter(photo => photo.kind === 'fix');
  const place = defect ? locationLine(defect) : '';
  return <>
    <Sheet open={id !== null} onOpenChange={value => { if (!value && !busy) onClose(); }}><SheetContent className="w-full overflow-y-auto sm:max-w-xl" data-testid="defect-detail">
      <SheetTitle className="pr-8">{defect?.title ?? 'Defect'}</SheetTitle>
      <SheetDescription>{defect ? [projectName(defect.project_id), place].filter(Boolean).join(' · ') : 'Loading the defect…'}</SheetDescription>
      {error && <p role="alert" className="mt-4 rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">{error}</p>}
      {!defect ? !error && <div className="mt-6"><PanelSkeleton lines={5} label="Loading defect" /></div> : <div className="mt-5 space-y-6">
        <div className="flex flex-wrap items-center gap-2"><StatusChip status={defect.status} /><PriorityChip priority={defect.priority} /><OverdueTag defect={defect} /></div>
        {closed && <p role="note" className="rounded-md border border-border bg-surface px-4 py-3 text-sm text-muted-foreground">This defect is closed{defect.closed_at ? ` (${formatMoment(defect.closed_at)})` : ''} and can no longer be changed.</p>}
        <DefectActions defect={portal ? portalDefect(defect) : defect} busy={busy} onEdit={() => onEdit(defect)} onDelete={() => setConfirmDelete(true)} onMarkFixed={() => { setFixError(null); setFixing(true); }}
          onApprove={() => void change(() => api().approve(defect.defect_id), 'Fix approved').catch(report)} onSendBack={() => { setBackError(null); setSendingBack(true); }} />
        <SignOffPanel defect={defect} />
        {defect.description && <p className="whitespace-pre-wrap break-words text-sm text-foreground">{defect.description}</p>}
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
          <Detail label="Project">{projectName(defect.project_id)}</Detail>
          <Detail label="Location">{place || 'Not recorded'}</Detail>
          <Detail label="Type">{defect.defect_type || 'Not recorded'}</Detail>
          <Detail label="Assigned to">{[companyName(companies, defect), defect.assigned_user_id != null ? nameOf(defect.assigned_user_id) : ''].filter(Boolean).join(' · ')}</Detail>
          <Detail label="Reported">{[formatMoment(defect.reported_at), defect.reported_by_user_id != null ? nameOf(defect.reported_by_user_id) : ''].filter(Boolean).join(' · ') || 'Not recorded'}</Detail>
          <Detail label="Target date">{defect.target_completion ? formatAuDate(defect.target_completion.slice(0, 10)) : 'None set'}</Detail>
          <Detail label="Due">{defect.due_date ? formatAuDate(defect.due_date.slice(0, 10)) : 'Not set'}</Detail>
          {defect.fixed_at && <Detail label="Fixed">{formatMoment(defect.fixed_at)}</Detail>}
          {defect.closed_at && <Detail label="Closed">{formatMoment(defect.closed_at)}</Detail>}
        </dl>
        {defect.fix_description && <div className="rounded-lg border border-border bg-surface p-4"><h3 className="text-sm font-semibold">What was fixed</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm text-muted-foreground">{defect.fix_description}</p></div>}
        <section aria-label="Photos" className="space-y-4">
          <h3 className="text-sm font-semibold">Photos</h3>
          {photos === null ? <PanelSkeleton lines={2} label="Loading photos" /> : <>
            <PhotoGroup title="Reported" photos={reportPhotos} empty="No photos were added when this was reported." onEnlarge={photo => void enlarge(photo)}
              action={!closed && can(defect, 'edit') && <><input ref={addPhoto} type="file" accept={PHOTO_ACCEPT} multiple className="sr-only" tabIndex={-1} aria-label="Add report photos" onChange={event => { void addReportPhotos(event.target.files); event.target.value = ''; }} /><Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => addPhoto.current?.click()}><ImagePlus /> Add photo</Button></>} />
            {!fixing && <UploadLine state={upload} />}
            <PhotoGroup title="Fix" photos={fixPhotos} empty="No fix photos yet." onEnlarge={photo => void enlarge(photo)} />
          </>}
        </section>
        <section aria-label="History" className="space-y-3"><h3 className="text-sm font-semibold">History</h3>{events === null ? <PanelSkeleton lines={3} label="Loading history" /> : <HistoryTimeline events={events} nameOf={nameOf} />}</section>
      </div>}
    </SheetContent></Sheet>

    <Dialog open={enlarged !== null} onOpenChange={value => { if (!value) setEnlarged(null); }}><DialogContent className="max-w-3xl">
      <DialogHeader><DialogTitle className="break-all pr-6 text-base">{enlarged?.name}</DialogTitle><DialogDescription className="sr-only">Enlarged photo</DialogDescription></DialogHeader>
      {enlarged?.url ? <img src={enlarged.url} alt={enlarged.name} className="max-h-[75dvh] w-full rounded-lg object-contain" /> : <p role="status" className="py-10 text-center text-sm text-muted-foreground">Loading photo…</p>}
    </DialogContent></Dialog>

    <FormSheet open={fixing} locked={busy} onClose={() => setFixing(false)} title="Mark as fixed" helper="Say what was done and add a photo of the finished work." onSubmit={submitFix}
      footer={<MarkFixedActions description={fix.description} photoCount={fix.photos.length} busy={busy} onCancel={() => setFixing(false)} />}>
      <Field label="Photo of the fix" required hint="Take a photo of the finished work, or choose one."><PhotoPicker label="Photo of the fix" photos={fix.photos} onChange={next => setFix(current => ({ ...current, photos: next }))} problem={fix.photos.map(checkPhoto).find(Boolean)} /></Field>
      <Field label="What was fixed" htmlFor="defect-fix-description" required hint="Describe the work that was done."><NotesField id="defect-fix-description" label="What was fixed" value={fix.description} limit={2000} placeholder="e.g. Replaced the cracked tile and re-grouted" onChange={value => setFix(current => ({ ...current, description: value }))} /></Field>
      <UploadLine state={upload} />
      {fixError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{fixError}</p>}
    </FormSheet>

    <Dialog open={sendingBack} onOpenChange={value => { if (!value && !busy) setSendingBack(false); }}><DialogContent>
      <DialogHeader><DialogTitle>Send back</DialogTitle><DialogDescription>Tell the trade what still needs doing. The defect returns to them as open.</DialogDescription></DialogHeader>
      <form onSubmit={submitBack} className="space-y-3">
        <Textarea aria-label="Reason for sending back" rows={3} maxLength={2000} value={reason} className="text-base" placeholder="e.g. Paint finish still patchy near the window" onChange={event => { setReason(event.target.value); setBackError(null); }} />
        {backError && <p role="alert" className="text-sm text-destructive">{backError}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" disabled={busy} onClick={() => setSendingBack(false)}>Cancel</Button><Button type="submit" disabled={busy || reason.trim().length < MIN_REASON}>{busy ? 'Sending…' : 'Send back'}</Button></div>
      </form>
    </DialogContent></Dialog>

    <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Delete this defect?</AlertDialogTitle><AlertDialogDescription>“{defect?.title}” and its photos will be removed. This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Keep it</AlertDialogCancel><AlertDialogAction onClick={() => { if (!defect) return; void (async () => { setBusy(true); try { await api().remove(defect.defect_id); toast.success('Defect deleted'); onChanged(); onClose(); } catch (cause) { if (!quiet(cause)) report(cause); } finally { setBusy(false); } })(); }}>Delete defect</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </>;
}

function DefectFormSheet({ open, editing, projects, viewer, defaultProject, lockProject, onClose, onSaved }: { open: boolean; editing: ApiDefect | null; projects: ProjectChoice[]; viewer: DefectViewer; defaultProject: string; lockProject: boolean; onClose: () => void; onSaved: (defect: ApiDefect) => void }) {
  const [form, setForm] = useState<DefectForm>(emptyDefectForm());
  const [photos, setPhotos] = useState<File[]>([]);
  const [tried, setTried] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upload, setUpload] = useState<UploadState>(null);
  const [blocked, setBlocked] = useState<Blocked | null>(null);
  const today = useMemo(() => new Date(), [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return;
    setForm(editing ? formFromDefect(editing) : emptyDefectForm(defaultProject)); setPhotos([]); setTried(false); setError(null); setUpload(null); setMore(Boolean(editing?.description));
    // The form is filled once each time it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing]);
  const companies = useCompanies(useMemo(() => (form.projectId ? [form.projectId] : []), [form.projectId]));
  const loaded = form.projectId ? companies[form.projectId] : undefined;
  const trades = tradeCompanies(loaded ?? []);
  const canAssign = viewer === 'staff';
  const issues = defectFormIssues(form);
  const photoProblem = photos.map(checkPhoto).find(Boolean);
  const set = (patch: Partial<DefectForm>) => setForm(current => ({ ...current, ...patch }));
  const projectName = (id: string) => projects.find(project => project.id === id)?.name ?? (id ? `Project ${id}` : '');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (issues.title || issues.project || photoProblem) { setTried(true); return; }
    void save(false);
  }
  /** `rethrow` is used by the hire gate, which shows a failed second try itself. */
  async function save(rethrow: boolean) {
    setBusy(true); setError(null);
    try {
      if (editing) { const body = updateBody(editing, form, canAssign); const saved = Object.keys(body).length ? await api().update(editing.defect_id, body) : editing; toast.success('Defect updated'); onSaved(saved ?? editing); return; }
      const made = await api().create(createBody(form, canAssign));
      let failed = '';
      for (const photo of photos) {
        try { await uploadDefectPhoto(api(), API_URL ?? '', made.defect_id, photo, 'report', { onProgress: percent => setUpload({ name: photo.name, percent }) }); }
        catch (cause) { failed = defectErrorMessage(cause, 'A photo could not be uploaded.'); break; }
      }
      if (failed) toast.error(`The defect was saved, but a photo was not uploaded: ${failed} You can add it from the defect.`); else toast.success('Defect reported');
      onSaved(made);
    } catch (cause) {
      // The trade company's documents are not in order: show what is missing instead of an error.
      const gate = canAssign && form.assignedOrgId ? blockedFromError(cause) : null;
      if (gate && !rethrow) { setBlocked(gate); return; }
      if (rethrow) throw cause;
      if (!quiet(cause)) setError(defectErrorMessage(cause, 'The defect could not be saved. Please try again.'));
    }
    finally { setUpload(null); setBusy(false); }
  }

  return <><FormSheet open={open} locked={busy} onClose={onClose} title={editing ? 'Edit defect' : 'New defect'} helper={editing ? 'Change what you need, then save.' : 'A photo and a few words are enough. Add the rest if you have it.'} onSubmit={submit}
    footer={<FormActions onCancel={onClose} busy={busy} label={editing ? 'Save changes' : 'Report defect'} />}>
    {!editing && <Field label="Photo" hint="A photo helps the trade find and fix it."><PhotoPicker label="Photo" photos={photos} onChange={setPhotos} problem={photoProblem} /></Field>}
    <Section title="The essentials">
      <Field label="Title" htmlFor="defect-title" required hint="Say what is wrong, in a few words." error={tried ? issues.title : null}><Input id="defect-title" className="h-11 text-base" maxLength={160} placeholder="e.g. Cracked tile in ensuite" value={form.title} onChange={event => set({ title: event.target.value })} /></Field>
      {editing || lockProject ? <Field label="Project"><p className="text-sm text-muted-foreground">{projectName(form.projectId)}</p></Field>
        : <Field label="Project" required hint="Choose the project this defect is on." error={tried ? issues.project && (projects.length ? issues.project : 'Create a project first, then report its defects.') : null}>
          {projects.length <= 6 ? <ChoiceCards label="Project" variant="segmented" value={form.projectId} options={projects.map(project => ({ value: project.id, label: project.name }))} onChange={value => set({ projectId: value, assignedOrgId: '' })} />
            : <PersonPicker label="Project" value={projectName(form.projectId)} none={null} addLabel={null} search="Search projects" entries={projects.map(project => ({ name: project.name }))} onChange={name => set({ projectId: projects.find(project => project.name === name)?.id ?? '', assignedOrgId: '' })} />}
          {!projects.length && !tried && <p className="text-sm text-muted-foreground">Create a project first, then report its defects.</p>}
        </Field>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Area" htmlFor="defect-area" hint="The part of the building, such as Level 2 or Kitchen."><Input id="defect-area" className="h-11 text-base" maxLength={120} placeholder="e.g. Level 2" value={form.area} onChange={event => set({ area: event.target.value })} /></Field>
        <Field label="Specific location" htmlFor="defect-location" hint="Exactly where, such as the north wall by the window."><Input id="defect-location" className="h-11 text-base" maxLength={160} placeholder="e.g. North wall, by the window" value={form.specificLocation} onChange={event => set({ specificLocation: event.target.value })} /></Field>
      </div>
      <Field label="Priority" hint="How urgent the fix is."><ChoiceCards label="Priority" columns="grid-cols-2 sm:grid-cols-4" value={form.priority} options={DEFECT_PRIORITIES.map(value => ({ value, label: PRIORITY_CHIP[value].label, tone: PRIORITY_CHIP[value].tone, hint: PRIORITY_CHIP[value].hint }))} onChange={value => set({ priority: DEFECT_PRIORITIES.find(item => item === value) ?? 'medium' })} /></Field>
      {canAssign && <Field label="Assign to" hint="The trade company that should fix it. Only trades on this project can be chosen.">
        {!form.projectId ? <p className="text-sm text-muted-foreground">Choose a project to see its trade companies.</p> : loaded === undefined ? <p role="status" className="text-sm text-muted-foreground">Loading trade companies…</p>
          : trades.length ? <ChoiceCards label="Assign to" variant="segmented" value={form.assignedOrgId} options={[{ value: '', label: 'Unassigned' }, ...trades.map(company => ({ value: company.id, label: company.name }))]} onChange={value => set({ assignedOrgId: value })} />
          : <p className="text-sm text-muted-foreground">No trade companies are on this project yet. You can assign this later.</p>}
      </Field>}
      <Field label="Target date" hint="When it should be fixed by. Leave empty to use the usual time for its priority."><DateField label="Target date" value={form.targetCompletion} today={today} onChange={value => set({ targetCompletion: value })} /></Field>
      {editing && (editing.status === 'open' || editing.status === 'in_progress') && <Field label="Status" hint="Mark it in progress once work has started."><ChoiceCards label="Status" variant="segmented" value={form.status} options={[{ value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }]} onChange={value => set({ status: value === 'in_progress' ? 'in_progress' : 'open' })} /></Field>}
    </Section>
    <MoreDetails open={more} onOpenChange={setMore}><Field label="Description" htmlFor="defect-description" hint="Anything else the trade should know."><NotesField id="defect-description" label="Description" value={form.description} limit={2000} placeholder="What you saw and anything that will help fix it" onChange={value => set({ description: value })} /></Field></MoreDetails>
    <UploadLine state={upload} />
    {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error}</p>}
  </FormSheet>
  <ComplianceBlockedSheet blocked={blocked} projectId={form.projectId} orgId={form.assignedOrgId} company={trades.find(company => company.id === form.assignedOrgId)?.name ?? ''} onClose={() => setBlocked(null)} retry={() => save(true)} />
  </>;
}
