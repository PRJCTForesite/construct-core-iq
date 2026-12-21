import { BETA_PREVIEW_KEY } from '@/content/onboarding';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { announceCreated, viewRecord } from '@/lib/record-highlight';
import { PlatformContext as Context, type LiveDataState } from './platform-context';
import { makeRecord, type PlatformRecord, type RecordKind } from '@/content/platform';
import { createMockRecordService } from '@/lib/services/mockRecordService';
import { createLiveRecordService, isLiveKind, LIVE_KINDS } from '@/lib/services/liveRecordService';
import { ApiError, isApiErrorCode } from '@/lib/api/apiClient';
import { createLiveClient, isNoticeError } from '@/lib/services/liveClient';
import { activeMembership, hasNoOrganisation, isOrganisationError, isOutsideRole, isSessionExpired, ORGANISATION_CHANGE_EVENT, readLiveSession } from '@/lib/services/liveAuth';
import { API_URL, liveDataEnabled, readLivePreference, writeLivePreference } from '@/lib/api/config';
import { authService } from '@/lib/services/authService';
import { canUseModule } from '@/lib/services/permissionsService';
import { rolePermissions, type Role, INITIAL_USERS } from '@/content/permissions';

const errorText = (error: unknown) => (error instanceof ApiError && error.status === 403 ? 'Your access on this project does not allow that change.' : error instanceof Error ? error.message : 'Something went wrong talking to the Foresite server.');
/** Modules outside companies can only view; the API rejects their changes with 403. */
const OUTSIDE_READ_ONLY = new Set(['Projects', 'Tasks', 'Documents', 'Project', 'Task', 'Document']);
const sendToChooser = () => { window.location.assign('/login/workspaces'); };
/** An expired or rejected sign-in ends the session and returns to sign-in. True when handled. */
const sendToSignIn = (error: unknown) => { if (!isSessionExpired(error)) return false; authService.logout(); window.location.assign('/login'); return true; };
const readOutside = () => { const session = readLiveSession(); return session ? isOutsideRole(activeMembership(session)?.role) : false; };

export function PlatformProvider({ children }: { children: ReactNode }) {
  const [service, setService] = useState(createMockRecordService);
  const [records, setRecords] = useState(() => service.getRecords());
  const [role, setRoleState] = useState<Role>('Owner');
  const [permissions, setPermissions] = useState(rolePermissions('Owner'));
  const [editing, setEditing] = useState<PlatformRecord | null>(null);
  const [saveError, setSaveError] = useState<ApiError | null>(null);
  const [notifications, setNotifications] = useState(['Assigned task: waterproofing inspection', 'Defect DEF-0035 requires approval', 'Financial warning: Morrison invoice overdue', 'Project health changed: Oakwood House', 'Kitchen variation awaiting approval']);
  const [outsideCompany, setOutsideCompany] = useState(false);
  const [liveData, setLiveData] = useState<LiveDataState>({ status: API_URL ? 'off' : 'unconfigured', baseUrl: API_URL, message: '', lastSynced: null, counts: { projects: 0, tasks: 0 }, saving: false });
  const edit = (record: PlatformRecord | null) => { setSaveError(null); setEditing(record); };

  // Async work reads the latest store through refs. databaseMode stays true once live data has loaded.
  const serviceRef = useRef(service); serviceRef.current = service;
  const recordsRef = useRef(records); recordsRef.current = records;
  const databaseMode = useRef(false);
  // False until the chosen organisation's projects and tasks have arrived at least once.
  const loaded = useRef(false);
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const live = useMemo(() => (API_URL ? createLiveRecordService(createLiveClient()) : null), []);

  const refreshLive = useCallback(async (quiet = false) => {
    if (!live) return;
    if (!quiet) setLiveData(state => ({ ...state, status: loaded.current ? 'live' : 'connecting', message: '' }));
    try {
      const rows = await live.load();
      databaseMode.current = true;
      loaded.current = true;
      setRecords(serviceRef.current.replaceKinds(LIVE_KINDS, rows));
      setLiveData(state => ({ ...state, status: 'live', message: '', lastSynced: new Date().toISOString(), counts: { projects: rows.filter(r => r.kind === 'Project').length, tasks: rows.filter(r => r.kind === 'Task').length } }));
    } catch (error) {
      if (sendToSignIn(error)) return;
      if (isOrganisationError(error)) { sendToChooser(); return; }
      setLiveData(state => ({ ...state, status: 'error', message: errorText(error) }));
    }
  }, [live]);

  useEffect(() => {
    const preview = window.sessionStorage.getItem(BETA_PREVIEW_KEY);
    if (preview === 'administrator') { setRoleState('Administrator'); setPermissions(rolePermissions('Administrator')); }
    else if (preview === 'client' || preview === 'trade') { const r = preview === 'client' ? 'Client' : 'Trade'; setRoleState(r); setPermissions(rolePermissions(r)); }
    setOutsideCompany(readOutside());
    if (!liveDataEnabled({ url: API_URL, preference: readLivePreference(), isDev: import.meta.env.DEV })) return;
    // Someone with no organisation has nothing to load: they set up their company first.
    const session = readLiveSession();
    if (session && hasNoOrganisation(session)) { sendToChooser(); return; }
    // A signed-in person never sees sample projects or tasks, even while their own are loading.
    if (session) { databaseMode.current = true; setRecords(serviceRef.current.replaceKinds(LIVE_KINDS, [])); }
    void refreshLive();
  }, [refreshLive]);

  // Switching organisation drops cached projects and tasks, then reloads them for the new organisation.
  useEffect(() => {
    const onChange = () => {
      setOutsideCompany(readOutside());
      for (const timer of timers.current.values()) clearTimeout(timer);
      timers.current.clear();
      if (!databaseMode.current) return;
      loaded.current = false;
      setRecords(serviceRef.current.replaceKinds(LIVE_KINDS, []));
      setLiveData(state => ({ ...state, counts: { projects: 0, tasks: 0 } }));
      void refreshLive();
    };
    window.addEventListener(ORGANISATION_CHANGE_EVENT, onChange);
    return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, onChange);
  }, [refreshLive]);
  const handleLiveError = (error: unknown) => { if (sendToSignIn(error)) return; if (isOrganisationError(error)) sendToChooser(); };
  const showInlineSaveError = (error: unknown, record: PlatformRecord) => {
    if (!(error instanceof ApiError)) return false;
    // Subscription and guest-place replies open their own card (LiveNotices), so no error toast follows.
    if (isNoticeError(error)) return true;
    if (!isApiErrorCode(error, 402, 'upgrade_required') && !isApiErrorCode(error, 409, 'company_people_limit')) return false;
    edit(record);
    setSaveError(error);
    return true;
  };

  const loadSamples = (seed: PlatformRecord[]) => { if (records.some(r => !service.isSample(r.id))) return; const next = createMockRecordService(seed); setService(next); setRecords(next.getRecords()); };
  const notify = (n: string) => setNotifications(old => [n, ...old]);
  const managed = (r: PlatformRecord) => Boolean(live) && databaseMode.current && isLiveKind(r.kind);

  const save = (r: PlatformRecord, keepOpen = false) => {
    if (!managed(r) || !live) {
      const { records: next, clearedSamples } = service.saveRecord(r);
      setRecords(next);
      if (clearedSamples) toast.success(`Sample ${r.kind.toLowerCase()} records removed — only your data is kept now.`);
      notify(`${r.kind} updated: ${r.title}`);
      if (!keepOpen) edit(null);
      return;
    }
    setSaveError(null);
    if (!r.remote) {
      // New database records: wait for the server, keep the form open on failure.
      setLiveData(state => ({ ...state, saving: true }));
      live.save(r, recordsRef.current)
        .then(async () => { toast.success(`${r.kind} created`, { description: `${r.title} · saved to your Foresite database`, action: { label: 'View', onClick: () => viewRecord(r.kind, r.title) } }); notify(`${r.kind} created: ${r.title}`); if (!keepOpen) edit(null); await refreshLive(true); announceCreated(r.kind, r.title); })
        .catch(error => { handleLiveError(error); if (!showInlineSaveError(error, r)) toast.error(`${r.kind} not saved: ${errorText(error)}`); })
        .finally(() => setLiveData(state => ({ ...state, saving: false })));
      return;
    }
    // Existing database records update on screen straight away; quick repeated edits are combined.
    setRecords(service.saveRecord(r).records);
    if (!keepOpen) edit(null);
    const pending = timers.current.get(r.id);
    if (pending) clearTimeout(pending);
    timers.current.set(r.id, setTimeout(() => {
      timers.current.delete(r.id);
      live.save(r, recordsRef.current)
        .then(() => { if (!keepOpen) toast.success(`${r.kind} updated in your Foresite database`); notify(`${r.kind} updated: ${r.title}`); })
        .catch(error => { handleLiveError(error); if (!showInlineSaveError(error, r)) toast.error(`${r.kind} change not saved: ${errorText(error)}`); })
        .finally(() => { void refreshLive(true); });
    }, keepOpen ? 700 : 0));
  };

  const remove = (id: string) => {
    const record = records.find(r => r.id === id);
    setRecords(service.deleteRecord(id));
    if (record && managed(record) && record.remote && live) {
      live.remove(record)
        .then(() => toast.success(`${record.kind} deleted from your Foresite database`))
        .catch(error => { handleLiveError(error); if (!isNoticeError(error)) toast.error(`${record.kind} not deleted: ${errorText(error)}`); })
        .finally(() => { void refreshLive(true); });
    }
  };

  const create = (kind: RecordKind) => {
    const draft = makeRecord(kind, '');
    // In database mode, link new records to a real project rather than a sample name.
    const firstProject = databaseMode.current ? records.find(r => r.kind === 'Project') : undefined;
    // While live projects are still loading nothing is pre-filled, so a sample project can never be chosen.
    const linked = kind === 'Project' ? draft : firstProject ? { ...draft, project: firstProject.title } : databaseMode.current && isLiveKind(kind) ? { ...draft, project: '' } : draft;
    // Database records start without sample defaults (demo person, fixed date).
    edit(databaseMode.current && isLiveKind(kind) ? { ...linked, date: '', person: 'Unassigned', responsible: '', notified: '' } : linked);
  };

  const connectLiveData = () => { writeLivePreference('on'); void refreshLive(); };
  const disconnectLiveData = () => {
    writeLivePreference('off');
    databaseMode.current = false;
    loaded.current = false;
    setRecords(service.restoreSamples(LIVE_KINDS));
    setLiveData(state => ({ ...state, status: 'off', message: '', counts: { projects: 0, tasks: 0 } }));
  };

  const setRole = (r: Role) => { setRoleState(r); setPermissions(rolePermissions(r)); };
  return <Context.Provider value={{ records, loadSamples, role, setRole, permissions, setPermissions, save, remove, create, editing, edit, saveError, can: (m, a = 'View') => (outsideCompany && a !== 'View' && OUTSIDE_READ_ONLY.has(m) ? false : canUseModule(permissions, m, a)), outsideCompany, notifications, notify, dismissNotifications: () => setNotifications([]), isSample: service.isSample, liveData, connectLiveData, disconnectLiveData, refreshLiveData: () => { void refreshLive(); } }}>{children}</Context.Provider>;
}
export function usePlatform() { const value = useContext(Context); if (!value) throw new Error('PlatformProvider missing'); return value; }
export function useDemoIdentity() { const { role } = usePlatform(); return INITIAL_USERS.find(u => u.role === role) ?? INITIAL_USERS[0]; }
