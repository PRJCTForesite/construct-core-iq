import { WeatherPlaceholder } from './DashboardTiles';
import { DefectsLiveTile } from './DefectsWidget';
import { ItemButton } from '@/components/platform/ItemActions';
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { RotateCw, Flag } from "lucide-react";

import { MiniTile } from "@/components/app/DashboardTiles";
import { DOT_TONE, Meter, Panel, Pill, TEXT_TONE } from "@/components/app/primitives";
import type { OverviewState } from "@/components/app/useDashboardLive";
import { usePlatform } from "@/components/platform/PlatformProvider";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { projectRecordId, taskRecordId } from "@/lib/api/serializers";
import { figure, formatDue, isOverdue, isoDay, projectOnTrack, rows, text, widgetEntry, type Fields } from "@/lib/dashboard-live";
import type { WidgetId, WidgetSize } from "@/lib/workspace-preferences";
import { cn } from "@/lib/utils";

/* Live-mode dashboard tiles: figures come only from GET /dashboard/overview, never from samples. */

export const OVERVIEW_ERROR = "Could not load your dashboard figures. Try again.";
const NOTHING_OVERDUE = "Nothing overdue. Nice work.";
type TileProps = { title: string; size: WidgetSize };
const Empty = ({ children }: { children: ReactNode }) => <p className="px-4 py-6 text-sm text-muted-foreground sm:px-5">{children}</p>;

/** A widget the server has not built yet: title, muted badge and the server's reason. No figures. */
export function ComingSoonTile({ title, size, reason }: TileProps & { reason?: string | undefined }) {
  const badge = <Pill tone="muted">Coming soon</Pill>;
  if (size === "small") {
    return (
      <div data-coming-soon className="flex h-full min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-card p-3 shadow-panel">
        <span className="truncate text-[0.6875rem] font-medium text-muted-foreground">{title}</span>
        <span>{badge}</span>
        {reason && <p className="line-clamp-2 text-[0.6875rem] leading-snug text-muted-foreground">{reason}</p>}
      </div>
    );
  }
  return <Panel title={title} action={badge} className="h-full"><p data-coming-soon className="text-sm text-muted-foreground">{reason || "This widget is not available yet."}</p></Panel>;
}

function ErrorTile({ title, size, onRetry }: TileProps & { onRetry: () => void }) {
  const retry = <Button size="sm" variant="outline" onClick={onRetry}><RotateCw /> Retry</Button>;
  if (size === "small") {
    return (
      <div role="alert" className="flex h-full min-w-0 flex-col gap-1.5 rounded-xl border border-border bg-card p-3 shadow-panel">
        <span className="truncate text-[0.6875rem] font-medium text-muted-foreground">{title}</span>
        <p className="text-[0.6875rem] leading-snug text-foreground">{OVERVIEW_ERROR}</p>
        <div>{retry}</div>
      </div>
    );
  }
  return <Panel title={title} className="h-full"><div role="alert" className="space-y-3"><p className="text-sm text-foreground">{OVERVIEW_ERROR}</p>{retry}</div></Panel>;
}

function LoadingTile({ title, size }: TileProps) {
  if (size === "small") return <div aria-busy="true" className="h-full rounded-xl border border-border bg-card p-3 shadow-panel"><span className="block truncate text-[0.6875rem] font-medium text-muted-foreground">{title}</span><Skeleton className="mt-2 h-6 w-1/2" /><Skeleton className="mt-2 h-3 w-3/4" /></div>;
  return <Panel title={title} className="h-full"><div aria-busy="true" className="space-y-3"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-3/5" /></div></Panel>;
}

function ProjectName({ item, className }: { item: Fields; className?: string }) {
  const name = text(item, "project_name", "name") || "Project";
  const id = item["project_id"] ?? item["id"];
  if (typeof id !== "string" && typeof id !== "number") return <span className={className}>{name}</span>;
  return <Link to="/app/projects/$projectId" params={{ projectId: projectRecordId(id) }} className={cn("hover:text-azure", className)}>{name}</Link>;
}

/** Opens the task's form when the task is loaded; otherwise goes to the Tasks page. */
function TaskName({ item, className }: { item: Fields; className?: string }) {
  const { records, edit } = usePlatform();
  const name = text(item, "task_name", "title", "name") || "Task";
  const id = item["task_id"] ?? item["id"];
  const record = typeof id === "string" || typeof id === "number" ? records.find((r) => r.id === taskRecordId(id)) : undefined;
  if (record) return <button type="button" onClick={() => edit(record)} className={cn("text-left hover:text-azure", className)}>{name}</button>;
  return <Link to="/app/tasks" className={cn("hover:text-azure", className)}>{name}</Link>;
}

function ProjectsCount({ data, title, size }: TileProps & { data: Fields }) {
  const active = figure(data, "active_projects") ?? 0;
  const sub = `of ${figure(data, "total_projects") ?? 0} projects`;
  if (size === "small") return <MiniTile label={title} icon="projects" value={active} sub={sub} />;
  return <Panel title={title} className="h-full"><p className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{active}</p><p className="mt-1 text-sm text-muted-foreground">{sub}</p></Panel>;
}

function TaskRows({ items, large, today }: { items: Fields[]; large: boolean; today: string }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item, index) => {
        const due = text(item, "due_date");
        const late = isOverdue(due, today);
        const priority = text(item, "priority");
        return (
          <li key={`${text(item, "task_id", "id")}-${index}`} data-overdue={late || undefined} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 sm:px-5 sm:py-3">
            <span className={cn("h-9 w-1 shrink-0 rounded-full", late ? DOT_TONE.warn : DOT_TONE.info)} aria-hidden="true" />
            <span className="min-w-0">
              <TaskName item={item} className={cn("block w-full text-sm font-medium text-foreground", !large && "truncate")} />
              <span className="block truncate text-xs text-muted-foreground">
                <ProjectName item={item} /> · <span className={cn(late && "font-medium", late && TEXT_TONE.warn)}>{due ? `${late ? "Overdue · " : "Due "}${formatDue(due)}` : "No due date"}</span>
              </span>
            </span>
            {priority && <Pill tone={late ? "warn" : "muted"} className="shrink-0">{priority}</Pill>}
          </li>
        );
      })}
    </ul>
  );
}

function Priorities({ data, title, size, today }: TileProps & { data: Fields; today: string }) {
  const items = rows(data);
  const overdue = figure(data, "overdue_count") ?? items.filter((item) => isOverdue(text(item, "due_date"), today)).length;
  const dueToday = figure(data, "due_today_count") ?? items.filter((item) => text(item, "due_date").slice(0, 10) === today).length;
  const counts = `${overdue} overdue · ${dueToday} due today`;
  if (size === "small") return <MiniTile label={title} value={overdue} unit="overdue" tone={overdue ? "warn" : undefined} sub={`${dueToday} due today`} />;
  return (
    <Panel title={title} action={<span className={overdue ? TEXT_TONE.warn : "text-muted-foreground"}>{counts}</span>} className="h-full" bodyClassName="p-0 sm:p-0">
      {items.length ? <TaskRows items={items} large={size === "large"} today={today} /> : <Empty>{NOTHING_OVERDUE}</Empty>}
    </Panel>
  );
}

function Upcoming({ data, title, size, today }: TileProps & { data: Fields; today: string }) {
  const items = rows(data).filter(item=>text(item,'due_date').slice(0,10)<=today);
  if(size==='small')return <Link to="/app/tasks" className="flex h-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3 text-xs"><span>Today's to-do</span><strong className="text-lg">{items.length}</strong></Link>;
  return <Panel title="Today's to-do" className="h-full" bodyClassName="p-0 sm:p-0">{items.length?<TaskRows items={items} large={false} today={today}/>:<Empty>Nothing due today.</Empty>}{size==='large'&&<WeatherPlaceholder/>}</Panel>;
}

function reasons(item: Fields): string[] {
  const value = item["reasons"];
  if (!Array.isArray(value)) return [];
  return value.flatMap((reason) => (typeof reason === "string" ? [reason] : reason && typeof reason === "object" ? [text(reason as Fields, "message", "label")] : [])).filter(Boolean);
}

function ProjectsAttention({ data, title, size }: TileProps & { data: Fields }) {
  const {records}=usePlatform();
  const items = rows(data);
  if (size === "small") return <MiniTile label="Projects flagged" icon="projects" value={items.length} tone={items.length ? "warn" : undefined} sub={items.length ? text(items[0] ?? {}, "project_name") : "None need attention"} />;
  return (
    <Panel title={title} action={<span className="text-muted-foreground">{items.length} flagged</span>} className="h-full" bodyClassName="p-0 sm:p-0">
      {items.length ? (
        <ul className="divide-y divide-border">
          {items.map((item, index) => (
            <li key={`${text(item, "project_id", "id")}-${index}`} className="space-y-1 px-3 py-2.5 sm:px-5 sm:py-3">
              <ProjectName item={item} className="block truncate text-sm font-medium text-foreground" />
              <p className="text-xs text-muted-foreground">Stage: {text(item,'stage')||'not recorded'} · Next milestone: {text(item,'next_milestone')||records.filter(r=>r.kind==='Task'&&r.project===text(item,'project_name')&&!/Completed/.test(r.status)).sort((a,b)=>a.date.localeCompare(b.date))[0]?.title||'not recorded'} · Schedule variance: {text(item,'days_behind')?`${text(item,'days_behind')} days behind`:text(item,'days_ahead')?`${text(item,'days_ahead')} days ahead`:'not supplied'}</p><ul className="space-y-0.5">
                {reasons(item).map((message) => (
                  <li key={message} className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-2 text-xs text-muted-foreground">
                    <span className={cn("h-1.5 w-1.5 rounded-full", DOT_TONE.warn)} aria-hidden="true" />
                    <span>{message}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : <Empty>No projects need attention.</Empty>}
    </Panel>
  );
}

function ProjectHealth({ data, title, size }: TileProps & { data: Fields }) {
  const items = rows(data);
  const attention = items.filter((item) => !projectOnTrack(item)).length;
  if (size === "small") return <MiniTile label="Project health" value={attention} unit={`of ${items.length}`} tone={attention ? "warn" : "good"} sub={attention ? "need attention" : "all on track"} />;
  return (
    <Panel title={title} action={<span className="text-muted-foreground">{attention} need attention</span>} className="h-full" bodyClassName="@container">
      {items.length ? (
        <ul className={cn("grid gap-3", size === "large" && "@min-[40rem]:grid-cols-2")}>
          {items.map((item, index) => {
            const work = figure(item, "work_progress_percent") ?? 0, programme = figure(item, "programme_progress_percent") ?? 0;
            const good = projectOnTrack(item);
            return (
              <li key={`${text(item, "project_id", "id")}-${index}`} className="min-w-0 rounded-lg border border-border bg-surface p-3">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                  <ProjectName item={item} className="truncate text-sm font-medium text-foreground" />
                  <Pill tone={good ? "good" : "warn"}>{good ? "On track" : "Needs attention"}</Pill>
                </div>
                <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span>Work done</span><Meter value={Math.max(0, Math.min(100, work))} tone={good ? "good" : "warn"} /><span className="tabular-nums text-foreground">{Math.round(work)}%</span>
                  <span>Programme</span><Meter value={Math.max(0, Math.min(100, programme))} tone="info" /><span className="tabular-nums text-foreground">{Math.round(programme)}%</span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">{figure(item, "open_task_count", "open_tasks", "open_count") ?? 0} open tasks · {figure(item, "overdue_task_count", "overdue_tasks", "overdue_count") ?? 0} overdue</p>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">No projects yet.</p>}
    </Panel>
  );
}

function LiveAlert({item}:{item:Fields}) {
 const {records}=usePlatform();const taskId=item['task_id'];const projectId=item['project_id'];
 const record=typeof taskId==='number'||typeof taskId==='string'?records.find(r=>r.id===taskRecordId(taskId)):undefined;
 const message=text(item,'message')||'Alert';
 if(record)return <ItemButton record={record} className="truncate text-sm font-medium">{message}</ItemButton>;
 if(typeof projectId==='number'||typeof projectId==='string')return <Link to="/app/projects/$projectId" params={{projectId:projectRecordId(projectId)}} className="truncate text-sm font-medium hover:text-azure">{message}</Link>;
 return <span className="truncate text-sm font-medium">{message}</span>;
}
function Alerts({ data, title, size }: TileProps & { data: Fields }) {
 const items=rows(data);const high=items.filter(item=>text(item,'severity').toLowerCase()==='high').length;
 if(size==='small')return <MiniTile label={title} value={items.length} tone={high?'bad':undefined} sub={`${high} high priority`}/>;
 return <Panel title={title} className="h-full" action={<span>{items.length} open</span>} bodyClassName="p-0 sm:p-0"><ul className="divide-y divide-border">{items.map((item,index)=><li key={index} data-severity={text(item,'severity').toLowerCase()} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-4 py-2"><Flag className="size-4 text-construction"/><LiveAlert item={item}/><span className="text-xs text-muted-foreground">{text(item,'age')||'Age not supplied'}</span></li>)}</ul>{!items.length&&<Empty>{NOTHING_OVERDUE}</Empty>}</Panel>;
}

/** One live widget: loading, error with retry, "Coming soon", or the real figures. */
export function LiveTile({ id, title, size, overview, onRetry }: TileProps & { id: WidgetId; overview: OverviewState; onRetry: () => void }) {
  // Defects have their own server calls, so this widget does not wait on the overview.
  if (id === "defects-count") return <DefectsLiveTile title={title} size={size} />;
  if (overview.status === "loading") return <LoadingTile title={title} size={size} />;
  if (overview.status === "error") return <ErrorTile title={title} size={size} onRetry={onRetry} />;
  const entry = widgetEntry(overview.data, id);
  if (entry.kind === "unavailable") return <ComingSoonTile title={title} size={size} reason={entry.reason} />;
  const data = entry.kind === "ready" ? entry.data : {};
  // The server's as_of date decides what is overdue; the device date is only a fallback.
  const today = typeof overview.data.as_of === "string" && overview.data.as_of ? overview.data.as_of.slice(0, 10) : isoDay(new Date());
  switch (id) {
    case "projects-count": return <ProjectsCount data={data} title={title} size={size} />;
    case "priorities": return <Priorities data={data} title={title} size={size} today={today} />;
    case "upcoming": return <Upcoming data={data} title={title} size={size} today={today} />;
    case "projects": return <ProjectsAttention data={data} title={title} size={size} />;
    case "project-health": return <ProjectHealth data={data} title={title} size={size} />;
    case "alerts": return <Alerts data={data} title={title} size={size} />;
    default: return <ComingSoonTile title={title} size={size} />;
  }
}
