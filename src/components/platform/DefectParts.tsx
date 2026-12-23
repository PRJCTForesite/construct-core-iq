/** Display pieces for live defects; kept free of app state so they can be tested on their own. */
import { useRef, type ReactNode } from 'react';
import { Camera, Check, CircleDashed, ImagePlus, Images, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill, StatusPill } from '@/components/app/primitives';
import { FormActions } from '@/components/forms/FormKit';
import { formatAuDate } from '@/lib/form-kit';
import type { ApiDefect, ApiDefectEvent, ApiDefectSummary, ApiId, DefectAction } from '@/lib/api/foresiteApi';
import { can, daysOverdue, formatBytes, formatMoment, historyLine, locationLine, markFixedBlocked, overdueTag, PHOTO_ACCEPT, priorityChip, signOff, statusChip, SUMMARY_BOXES, summaryCount, type SummaryKey } from '@/lib/services/defects';
import { cn } from '@/lib/utils';

export function PriorityChip({ priority }: { priority: string | null | undefined }) { const chip = priorityChip(priority); return <Pill tone={chip.tone} className={chip.tone === 'warn' ? 'text-construction-text' : ''}>{chip.label}</Pill>; }
export function StatusChip({ status }: { status: string | null | undefined }) { const chip = statusChip(status); return <StatusPill tone={chip.tone}>{chip.label}</StatusPill>; }
export function OverdueTag({ defect }: { defect: Pick<ApiDefect, 'days_overdue'> }) { const days = daysOverdue(defect); return days > 0 ? <Pill tone="bad" className="font-semibold">{overdueTag(days)}</Pill> : null; }

/** The four boxes; each shows the server's number and filters the list when clicked. */
export function SummaryBoxes({ summary, active, onPick }: { summary: Partial<ApiDefectSummary> | null; active: SummaryKey | null; onPick: (key: SummaryKey) => void }) {
  return <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{SUMMARY_BOXES.map(box => <Button key={box.key} type="button" variant="outline" aria-pressed={active === box.key} data-summary={box.key} onClick={() => onPick(box.key)}
    className={cn('h-auto flex-col items-start whitespace-normal p-4 text-left', active === box.key && 'border-azure bg-azure/10 ring-1 ring-azure')}>
    <span className="text-xs text-muted-foreground">{box.label}</span>
    <span className="text-2xl font-semibold tabular-nums">{summary ? summaryCount(summary, box.key) : '–'}</span>
  </Button>)}</div>;
}

/** One defect in the list: title, priority, status, trade company, due date, overdue tag and photo count. */
export function DefectRow({ defect, company, onOpen }: { defect: ApiDefect; company: string; onOpen: () => void }) {
  const place = locationLine(defect);
  return <li>
    <button type="button" aria-label={`Open ${defect.title}`} onClick={onOpen} className="grid w-full cursor-pointer gap-2 px-4 py-3 text-left outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <span className="min-w-0">
        <span className="block break-words text-sm font-medium text-foreground">{defect.title}</span>
        <span className="block break-words text-xs text-muted-foreground">{[company, place, defect.due_date ? `Due ${formatAuDate(defect.due_date.slice(0, 10))}` : 'No due date'].filter(Boolean).join(' · ')}</span>
      </span>
      <span className="flex flex-wrap items-center gap-2">
        <OverdueTag defect={defect} /><PriorityChip priority={defect.priority} /><StatusChip status={defect.status} />
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground" aria-label={`${defect.photo_count ?? 0} photos`}><Images aria-hidden="true" className="h-3.5 w-3.5" />{defect.photo_count ?? 0}</span>
      </span>
    </button>
  </li>;
}

export type DefectActionHandlers = { onEdit: () => void; onDelete: () => void; onMarkFixed: () => void; onApprove: () => void; onSendBack: () => void };
/** A button appears only when its name is in the defect's own `actions`; a closed defect shows none. */
export function DefectActions({ defect, busy = false, ...on }: { defect: Pick<ApiDefect, 'actions' | 'status'>; busy?: boolean } & DefectActionHandlers) {
  if (defect.status === 'closed') return null;
  const show = (action: DefectAction) => can(defect, action);
  if (!(['edit', 'delete', 'mark_fixed', 'approve', 'send_back'] as const).some(show)) return null;
  return <div className="flex flex-wrap gap-2" data-testid="defect-actions">
    {show('mark_fixed') && <Button type="button" disabled={busy} onClick={on.onMarkFixed}>Mark as fixed</Button>}
    {show('approve') && <Button type="button" disabled={busy} onClick={on.onApprove}>Approve fix</Button>}
    {show('send_back') && <Button type="button" variant="outline" disabled={busy} onClick={on.onSendBack}>Send back</Button>}
    {show('edit') && <Button type="button" variant="outline" disabled={busy} onClick={on.onEdit}>Edit</Button>}
    {show('delete') && <Button type="button" variant="ghost" disabled={busy} className="text-destructive hover:text-destructive" onClick={on.onDelete}>Delete</Button>}
  </div>;
}

function Tick({ done, label, when }: { done: boolean; label: string; when: string | null | undefined }) {
  return <li className="flex items-center gap-2 text-sm">
    <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full', done ? 'bg-chart-5/15 text-chart-5' : 'bg-muted text-muted-foreground')}>{done ? <Check aria-hidden="true" className="h-4 w-4" /> : <CircleDashed aria-hidden="true" className="h-4 w-4" />}</span>
    <span className={done ? 'font-medium text-foreground' : 'text-muted-foreground'}>{label}</span>
    <span className="text-xs text-muted-foreground">{done ? formatMoment(when) : 'Not yet'}</span>
  </li>;
}
/** Shown while a defect is fixed: who has approved and who is still needed. */
export function SignOffPanel({ defect, children }: { defect: ApiDefect; children?: ReactNode }) {
  if (defect.status !== 'fixed') return null;
  const state = signOff(defect);
  return <section aria-label="Sign-off" className="space-y-3 rounded-lg border border-border bg-surface p-4">
    <h3 className="text-sm font-semibold">Sign-off</h3>
    <ul className="space-y-2"><Tick done={state.builder} label="Builder approved" when={defect.builder_approved_at} />{state.clientNeeded && <Tick done={state.client} label="Client approved" when={defect.client_approved_at} />}</ul>
    <p className="text-sm text-muted-foreground">{state.waiting}</p>
    {children}
  </section>;
}

export function HistoryTimeline({ events, nameOf }: { events: readonly ApiDefectEvent[]; nameOf?: (userId: ApiId) => string | undefined }) {
  if (!events.length) return <p className="text-sm text-muted-foreground">No history recorded yet.</p>;
  return <ol className="space-y-4 border-l border-border pl-4">{events.map(event => { const line = historyLine(event, nameOf); return <li key={String(event.event_id)} className="relative">
    <span aria-hidden="true" className="absolute -left-[1.3rem] top-1.5 h-2 w-2 rounded-full bg-azure" />
    <p className="text-sm font-medium text-foreground">{line.title}</p>
    {line.note && <p className="break-words text-sm text-muted-foreground">{line.note}</p>}
    <p className="text-xs text-muted-foreground">{formatMoment(event.created_at)}</p>
  </li>; })}</ol>;
}

/** Camera first (it opens the camera on a phone), then the file chooser; chosen photos are listed with a remove button. */
export function PhotoPicker({ photos, onChange, label, problem }: { photos: readonly File[]; onChange: (photos: File[]) => void; label: string; problem?: string | null | undefined }) {
  const camera = useRef<HTMLInputElement>(null); const chooser = useRef<HTMLInputElement>(null);
  const add = (list: FileList | null) => { if (list?.length) onChange([...photos, ...Array.from(list)]); };
  return <div className="space-y-2" data-testid="photo-picker">
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-label={`${label}: take a photo`} onChange={event => { add(event.target.files); event.target.value = ''; }} />
    <input ref={chooser} type="file" accept={PHOTO_ACCEPT} multiple className="sr-only" tabIndex={-1} aria-label={`${label}: choose photos`} onChange={event => { add(event.target.files); event.target.value = ''; }} />
    <div className="flex flex-wrap gap-2 rounded-xl border-2 border-dashed border-azure/50 bg-azure/5 p-3">
      <Button type="button" data-autofocus onClick={() => camera.current?.click()}><Camera /> Take a photo</Button>
      <Button type="button" variant="outline" onClick={() => chooser.current?.click()}><ImagePlus /> Choose from files</Button>
    </div>
    {photos.length > 0 && <ul className="space-y-1.5">{photos.map((photo, index) => <li key={`${photo.name}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm">
      <span className="min-w-0"><span className="block truncate font-medium">{photo.name}</span><span className="block text-xs text-muted-foreground">{formatBytes(photo.size)}</span></span>
      <Button type="button" size="icon" variant="ghost" aria-label={`Remove ${photo.name}`} onClick={() => onChange(photos.filter((_, at) => at !== index))}><X /></Button>
    </li>)}</ul>}
    {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
  </div>;
}

/** Save stays disabled until there is both a description and a photo of the fix. */
export function MarkFixedActions({ description, photoCount, busy, onCancel }: { description: string; photoCount: number; busy: boolean; onCancel: () => void }) {
  return <FormActions onCancel={onCancel} busy={busy} busyLabel="Saving…" label="Mark as fixed" blocked={markFixedBlocked(description, photoCount)} />;
}
