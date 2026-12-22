import { useMemo, useState, type ReactNode } from 'react';
import { INITIAL_RECORDS, type PlatformRecord } from '@/content/platform';
import { rolePermissions } from '@/content/permissions';
import { PlatformContext, type PlatformStore } from '@/components/platform/platform-context';
import { ReadDetail } from '@/components/app/WorkflowControls';

const ignore = () => {};

/** Public previews never load a session, connect to the API or change workspace records. */
export function WebsitePreviewProvider({ children }: { children: ReactNode }) {
  const [detail, setDetail] = useState<{ title: string; record?: PlatformRecord } | null>(null);
  const store = useMemo<PlatformStore>(() => ({
    records: INITIAL_RECORDS,
    role: 'Owner',
    permissions: rolePermissions('Owner'),
    liveData: { status: 'off', baseUrl: null, message: '', lastSynced: null, counts: { projects: 0, tasks: 0 }, saving: false },
    connectLiveData: ignore,
    disconnectLiveData: ignore,
    refreshLiveData: ignore,
    loadSamples: ignore,
    setRole: ignore,
    setPermissions: ignore,
    save: ignore,
    remove: ignore,
    create: kind => setDetail({ title: `New ${kind.toLowerCase()} · Sample preview` }),
    editing: null,
    edit: record => setDetail(record ? { title: record.title, record } : null),
    saveError: null,
    can: (_module, action = 'View') => action === 'View',
    outsideCompany: false,
    notifications: [],
    notify: ignore,
    dismissNotifications: ignore,
    isSample: id => INITIAL_RECORDS.some(record => record.id === id),
  }), []);

  return (
    <PlatformContext.Provider value={store}>
      {children}
      <ReadDetail title={detail?.title ?? null} onClose={() => setDetail(null)}>
        <p className="text-sm text-muted-foreground">Illustrative sample only. No changes are saved to a workspace.</p>
        {detail?.record && <dl className="grid gap-3 text-sm">
          <div><dt className="font-semibold">Project</dt><dd>{detail.record.project || 'Not assigned'}</dd></div>
          <div><dt className="font-semibold">Status</dt><dd>{detail.record.status}</dd></div>
          <div><dt className="font-semibold">Notes</dt><dd>{detail.record.notes || 'No notes recorded'}</dd></div>
        </dl>}
      </ReadDetail>
    </PlatformContext.Provider>
  );
}