/** The dashboard's "Quality defects" widget in live mode: figures and rows straight from the Defects server calls. */
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { MiniTile } from '@/components/app/DashboardTiles';
import { Panel, Pill } from '@/components/app/primitives';
import { usePlatform } from '@/components/platform/PlatformProvider';
import { Skeleton } from '@/components/ui/skeleton';
import { createDefectsApi, type ApiDefect, type ApiDefectSummary, type ApiId } from '@/lib/api/foresiteApi';
import { formatAuDate } from '@/lib/form-kit';
import { daysOverdue, mostOverdueFirst, overdueTag, summaryCount } from '@/lib/services/defects';
import { ORGANISATION_CHANGE_EVENT } from '@/lib/services/liveAuth';
import { liveClient } from '@/lib/services/liveClient';
import type { WidgetSize } from '@/lib/workspace-preferences';

export type DefectsWidgetData = { summary: ApiDefectSummary | null; defects: ApiDefect[] | null };
const ROWS: Record<WidgetSize, number> = { small: 0, medium: 5, large: 10 };

/** Small: open count and how many are 7+ days overdue. Larger: open defects, most overdue first, each opening its detail. */
export function DefectsWidgetView({ size, data, projectName }: { size: WidgetSize; data: DefectsWidgetData; projectName: (id: ApiId) => string }) {
  const open = data.summary ? summaryCount(data.summary, 'open_total') : null;
  const late = data.summary ? summaryCount(data.summary, 'overdue_7_days') : null;
  if (size === 'small') return <Link to="/app/defects" className="block h-full"><MiniTile label="Open defects" icon="defects" value={open ?? '–'} tone={late ? 'bad' : undefined} sub={late === null ? 'Not available yet' : `${late} overdue 7+ days`} /></Link>;
  const rows = mostOverdueFirst(data.defects ?? []).slice(0, ROWS[size]);
  return <Panel title="Quality defects" className="h-full" bodyClassName="p-0 sm:p-0" action={<Link to="/app/defects">View all</Link>}>
    <p className="px-4 pt-3 text-xs text-muted-foreground sm:px-5">{open === null ? 'Open defects' : `${open} open · ${late ?? 0} overdue 7+ days`} · most overdue first</p>
    {rows.length ? <ul className="divide-y divide-border">{rows.map(defect => { const days = daysOverdue(defect); return <li key={String(defect.defect_id)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-2.5 sm:px-5">
      <span className="min-w-0"><Link to="/app/defects" search={{ defect: String(defect.defect_id) }} className="block truncate text-sm font-medium hover:text-azure">{defect.title}</Link><span className="block truncate text-xs text-muted-foreground">{projectName(defect.project_id)} · {defect.due_date ? `Due ${formatAuDate(defect.due_date.slice(0, 10))}` : 'No due date'}</span></span>
      {days > 0 && <Pill tone="bad" className="shrink-0">{overdueTag(days)}</Pill>}
    </li>; })}</ul> : <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{data.defects === null ? 'Defects are not available yet.' : 'No open defects. Nice work.'}</p>}
  </Panel>;
}

export function DefectsLiveTile({ title, size }: { title: string; size: WidgetSize }) {
  const { records } = usePlatform();
  const [data, setData] = useState<DefectsWidgetData | 'loading'>('loading');
  const needRows = size !== 'small';
  useEffect(() => {
    let cancelled = false;
    const load = () => {
      const api = createDefectsApi(liveClient());
      // A part the server cannot give yet becomes an empty state, not an error.
      void Promise.all([api.summary().catch(() => null), needRows ? api.list().catch(() => null) : Promise.resolve(null)]).then(([summary, defects]) => { if (!cancelled) setData({ summary, defects }); });
    };
    load();
    window.addEventListener(ORGANISATION_CHANGE_EVENT, load);
    return () => { cancelled = true; window.removeEventListener(ORGANISATION_CHANGE_EVENT, load); };
  }, [needRows]);
  if (data === 'loading') return size === 'small'
    ? <div aria-busy="true" className="h-full rounded-xl border border-border bg-card p-3 shadow-panel"><span className="block truncate text-[0.6875rem] font-medium text-muted-foreground">{title}</span><Skeleton className="mt-2 h-6 w-1/2" /><Skeleton className="mt-2 h-3 w-3/4" /></div>
    : <Panel title="Quality defects" className="h-full"><div aria-busy="true" className="space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-3/5" /></div></Panel>;
  const projectName = (id: ApiId) => records.find(record => record.kind === 'Project' && String(record.remote?.id) === String(id))?.title ?? `Project ${id}`;
  return <DefectsWidgetView size={size} data={data} projectName={projectName} />;
}
