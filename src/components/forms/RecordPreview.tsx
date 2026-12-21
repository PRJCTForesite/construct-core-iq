/** "What this will look like": the card the matching main page shows, filled in as the person types. */
import { CalendarDays, FileText, ListChecks, Mail, MapPin, Paperclip, Phone } from 'lucide-react';
import { Avatar, Meter, Panel, Pill, StatusPill, type Tone } from '@/components/app/primitives';
import { HealthBadge } from '@/components/app/WorkflowControls';
import { DefectPhoto } from '@/components/app/DefectPhoto';
import { money, type PlatformRecord } from '@/content/platform';
import { formatAuDate, initialsOf } from '@/lib/form-kit';
import { PreviewCard } from './FormKit';

export function statusTone(status: string): Tone {
  if (/Overdue|Delayed|Critical|Expired|Rejected/i.test(status)) return 'bad';
  if (/Completed|Paid|Current|On Track|Active|Approved|Closed|Rectified|Read$/i.test(status)) return 'good';
  if (/At Risk|On hold|Awaiting|Pending|Ready|Draft|Planning|Unread/i.test(status)) return 'warn';
  return 'info';
}
export const PRIORITY_TONE: Record<string, Tone> = { Low: 'muted', Medium: 'info', High: 'warn', Critical: 'bad' };

const NAMELESS: Record<string, string> = { Project: 'Project name', Task: 'Task title', Defect: 'What’s wrong?', Document: 'Document title', Communication: 'Subject', Variation: 'Title', Client: 'Client name', Trade: 'Trade name', Event: 'Event title' };

export function RecordPreview({ record, showMoney = true }: { record: PlatformRecord; showMoney?: boolean }) {
  const title = record.title.trim();
  const name = <span className={title ? '' : 'text-muted-foreground'}>{title || NAMELESS[record.kind]}</span>;
  const due = record.date ? formatAuDate(record.date) : 'No date';
  if (record.kind === 'Project') return <PreviewCard><Panel className="overflow-hidden">
    {record.photo && <img src={record.photo} alt="" width={640} height={240} className="-mx-4 -mt-4 mb-4 h-24 w-[calc(100%+2rem)] max-w-none object-cover sm:-mx-5 sm:-mt-5 sm:w-[calc(100%+2.5rem)]" />}
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
      <Avatar initials={title ? initialsOf(title) : '–'} className="h-10 w-10 text-xs" />
      <span className="min-w-0"><span className="block truncate text-sm font-semibold">{name}</span><span className="block truncate text-xs text-muted-foreground">{[record.client, record.category !== 'Project' ? record.category : '', record.address].filter(Boolean).join(' · ') || 'No address yet'}</span></span>
      <StatusPill tone={statusTone(record.status)}>{record.status}</StatusPill>
    </div>
    <div className="mt-5 space-y-2"><div className="flex justify-between text-xs text-muted-foreground"><span>Completion</span><span className="tabular-nums text-foreground">{record.progress}%</span></div><Meter value={record.progress} /></div>
    <div className="mt-4 flex items-center justify-between gap-2 text-xs text-muted-foreground"><span className="text-sm font-medium tabular-nums text-foreground">{showMoney ? record.amount ? money(record.amount) : 'No budget yet' : 'Access Restricted'}</span><span>{record.date ? `Finish ${formatAuDate(record.date)}` : ''}</span></div>
  </Panel></PreviewCard>;
  if (record.kind === 'Task') return <PreviewCard><div className="rounded-lg border border-border bg-card p-4 shadow-panel">
    <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h4 className="font-semibold">{name}</h4><p className="mt-1 text-xs text-muted-foreground">{record.project || 'No project'} · {record.person || 'Unassigned'} · Due {due}</p></div><HealthBadge status={record.status} /></div>
    <div className="mt-3 flex flex-wrap items-center gap-2">{record.priority && <Pill tone={PRIORITY_TONE[record.priority] ?? 'info'}>{record.priority} priority</Pill>}<Pill>{record.status}</Pill>{record.checklist?.length ? <Pill><ListChecks className="h-3 w-3" />{record.checklist.filter(item => item.done).length}/{record.checklist.length}</Pill> : null}{record.attachment && <Pill><Paperclip className="h-3 w-3" />{record.attachment}</Pill>}</div>
  </div></PreviewCard>;
  if (record.kind === 'Defect') return <PreviewCard><div className="overflow-hidden rounded-lg border border-border bg-card shadow-panel">
    <DefectPhoto title={record.title} src={record.photo} className="h-28" />
    <div className="space-y-2 p-3"><h4 className="text-sm font-semibold">{name}</h4><p className="text-xs text-muted-foreground">{[record.project, record.location].filter(Boolean).join(' · ') || 'No project'}</p><div className="flex flex-wrap items-center gap-2"><HealthBadge status={record.status} severity={record.category} /><Pill tone={PRIORITY_TONE[record.category] ?? 'info'}>{record.category}</Pill></div><p className="text-xs text-muted-foreground">{record.person || 'Unassigned'} · Due {due}</p></div>
  </div></PreviewCard>;
  if (record.kind === 'Document') return <PreviewCard><div className="overflow-hidden rounded-lg border border-border bg-card">
    <span className="flex aspect-[5/2] items-center justify-center border-b border-border bg-surface"><FileText className="h-10 w-10 text-azure" /></span>
    <div className="p-3"><span className="block break-words text-sm font-semibold">{name}</span><span className="mt-1 block text-xs text-muted-foreground">{record.category} · Rev {record.revision || 'A'}</span><span className="mt-1 block text-xs text-muted-foreground">{record.project}{record.fileSize ? ` · ${record.fileSize}` : ''}</span></div>
  </div></PreviewCard>;
  const detail = record.kind === 'Client' || record.kind === 'Trade'
    ? <><span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{record.email || 'No email yet'}</span></span><span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5 shrink-0" />{record.phone || 'No phone yet'}</span></>
    : <><span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{record.project}</span></span><span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5 shrink-0" />{due}{record.kind === 'Event' && record.time ? ` · ${record.time}` : ''}</span></>;
  return <PreviewCard><div className="rounded-lg border border-border bg-card p-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><span className="break-words text-sm font-semibold">{name}</span><StatusPill tone={statusTone(record.status)}>{record.kind === 'Event' ? record.category : record.status}</StatusPill></div>
    <div className="mt-3 space-y-1.5 text-xs text-muted-foreground">{detail}</div>
    {record.kind === 'Variation' && <p className="mt-3 text-lg font-semibold tabular-nums">{showMoney ? record.amount ? money(record.amount) : '$ —' : 'Access Restricted'}</p>}
  </div></PreviewCard>;
}
