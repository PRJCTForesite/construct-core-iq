import { useMemo, useState, type CSSProperties } from 'react';
import { addDays, addMonths, format, startOfWeek, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, isSameMonth, parseISO } from 'date-fns';
import { ChevronLeft, ChevronRight, Phone, MessageSquare, Mail, Users, ClipboardCheck, HardHat, Truck, CalendarClock, ShieldAlert, Clock, MapPin, User, AlertTriangle, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/app/PermissionControls';
import { ModuleFrame } from './ModuleFrame';
import { usePlatform } from './PlatformProvider';
import { Pill } from '@/components/app/primitives';
import { CALENDAR_TYPES, CALENDAR_TYPE_NAMES, UPCOMING_RANGES, calendarType, timeOf, upcoming, whenLabel, type CalendarType, type UpcomingRange } from '@/content/calendar';
import type { PlatformRecord } from '@/content/platform';

const TODAY = new Date(2026, 9, 13);
const ICONS: Record<CalendarType, LucideIcon> = { Call: Phone, Message: MessageSquare, Email: Mail, Meeting: Users, Inspection: ClipboardCheck, 'Trade Booking': HardHat, Delivery: Truck, 'Task Due': CalendarClock, 'Permit Expiration': ShieldAlert };
const tone = (t: CalendarType) => ({ '--tone': CALENDAR_TYPES[t].tone }) as CSSProperties;
const chip = 'bg-[color-mix(in_oklab,var(--tone)_14%,transparent)] text-[color-mix(in_oklab,var(--tone)_80%,var(--foreground))]';

function TypeBadge({ type }: { type: CalendarType }) {
  const Icon = ICONS[type];
  return <span style={tone(type)} className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${chip}`}><Icon className="size-3" aria-hidden />{type}</span>;
}

function EventChip({ r, onOpen }: { r: PlatformRecord; onOpen: () => void }) {
  const t = calendarType(r); const Icon = ICONS[t];
  return <button type="button" style={tone(t)} onClick={onOpen} title={`${t} · ${r.title}`} className={`mb-1 flex w-full min-w-0 items-start gap-1.5 rounded-md border-l-[3px] border-(--tone) p-1.5 text-left text-xs transition hover:brightness-95 ${chip}`}>
    <Icon className="mt-0.5 size-3 shrink-0" aria-hidden />
    <span className="min-w-0"><span className="block truncate font-semibold text-foreground">{timeOf(r) && <span className="mr-1 tabular-nums opacity-70">{timeOf(r)}</span>}{r.title}</span><span className="block truncate text-muted-foreground">{r.project}</span></span>
  </button>;
}

export function CalendarModule() {
  const { records, edit } = usePlatform();
  const [view, setView] = useState('Month');
  const [date, setDate] = useState(TODAY);
  const [range, setRange] = useState<UpcomingRange>('Next 7 days');
  const [hidden, setHidden] = useState<CalendarType[]>([]);
  const start = view === 'Month' ? startOfWeek(startOfMonth(date), { weekStartsOn: 1 }) : view === 'Week' ? startOfWeek(date, { weekStartsOn: 1 }) : date;
  const end = view === 'Month' ? addDays(startOfWeek(endOfMonth(date), { weekStartsOn: 1 }), 6) : addDays(start, view === 'Week' ? 6 : 0);
  const days = eachDayOfInterval({ start, end });
  const events = useMemo(() => records.filter(r => r.kind === 'Event' || r.kind === 'Task').filter(r => !hidden.includes(calendarType(r))), [records, hidden]);
  const onDay = (day: Date) => events.filter(r => r.date === format(day, 'yyyy-MM-dd')).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));
  const next = upcoming(events, TODAY, range);
  const todayCount = onDay(TODAY).length;
  const urgent = next.filter(r => CALENDAR_TYPES[calendarType(r)].rank === 0 || r.priority === 'High').length;
  const shift = (n: number) => setDate(view === 'Month' ? addMonths(date, n) : addDays(date, view === 'Week' ? 7 * n : n));
  const toggle = (t: CalendarType) => setHidden(h => h.includes(t) ? h.filter(x => x !== t) : [...h, t]);
  const families = ['Communication', 'Site & people', 'Deadlines'] as const;

  return <ModuleFrame title="Calendar" meta="Meetings, inspections, deliveries, calls and deadlines" kind="Event">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between">
      <div className="flex min-w-0 items-center gap-2">
        <Button variant="outline" size="icon" aria-label="Previous period" onClick={() => shift(-1)}><ChevronLeft /></Button>
        <Button variant="outline" size="icon" aria-label="Next period" onClick={() => shift(1)}><ChevronRight /></Button>
        <h2 className="truncate text-lg font-bold">{format(date, view === 'Day' ? 'EEEE d MMMM' : 'MMMM yyyy')}</h2>
        <Button variant="ghost" size="sm" onClick={() => setDate(TODAY)}>Today</Button>
      </div>
      <div className="flex shrink-0 gap-1 rounded-lg bg-muted p-1">{['Day', 'Week', 'Month'].map(v => <Button key={v} size="sm" variant={view === v ? 'default' : 'ghost'} onClick={() => setView(v)}>{v}</Button>)}</div>
    </div>

    <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-label="Event type filters">
      {families.map(f => <div key={f} className="flex flex-wrap items-center gap-1.5"><span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{f}</span>
        {CALENDAR_TYPE_NAMES.filter(t => CALENDAR_TYPES[t].family === f).map(t => { const Icon = ICONS[t]; const off = hidden.includes(t); return <button key={t} type="button" aria-pressed={!off} onClick={() => toggle(t)} style={tone(t)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${off ? 'border-border text-muted-foreground opacity-50 line-through' : `border-transparent ${chip}`}`}><Icon className="size-3" aria-hidden />{t}</button>; })}
      </div>)}
    </div>

    <div className="grid gap-4 @container xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="@container overflow-hidden rounded-xl border border-border bg-card">
        {view !== 'Day' && <div className="hidden grid-cols-7 border-b border-border bg-muted/60 @min-[44rem]:grid">{days.slice(0, 7).map(d => <span key={d.toISOString()} className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{format(d, 'EEE')}</span>)}</div>}
        <ul className={view === 'Day' ? 'hidden' : 'divide-y divide-border @min-[44rem]:hidden'} aria-label="Agenda">
          {days.filter(day => view === 'Week' || onDay(day).length).map(day => <li key={day.toISOString()} className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-3 p-3"><span className={isSameDay(day, TODAY) ? 'text-xs font-bold text-azure' : 'text-xs text-muted-foreground'}>{format(day, 'EEE d')}</span><div className="min-w-0">{onDay(day).map(r => <EventChip key={r.id} r={r} onOpen={() => edit(r)} />)}{!onDay(day).length && <p className="text-xs text-muted-foreground">Nothing scheduled</p>}</div></li>)}
          {view === 'Month' && !days.some(d => onDay(d).length) && <li className="p-6 text-center text-sm text-muted-foreground">Nothing scheduled this month</li>}
        </ul>
        <div className={view === 'Day' ? 'grid' : 'hidden grid-cols-7 @min-[44rem]:grid'}>
          {days.map(day => { const today = isSameDay(day, TODAY); const out = view === 'Month' && !isSameMonth(day, date); const items = onDay(day); return <div key={day.toISOString()} className={`min-h-32 min-w-0 border-b border-r border-border p-1.5 ${out ? 'bg-muted/40' : ''} ${today ? 'bg-azure/5' : ''}`}>
            <div className="mb-1.5 flex items-center justify-between text-xs"><span className={today ? 'grid size-6 place-items-center rounded-full bg-azure font-bold text-azure-foreground' : out ? 'px-1 text-muted-foreground/60' : 'px-1 font-medium text-foreground'}>{format(day, view === 'Day' ? 'EEE d MMM' : 'd')}</span>{items.length > 3 && view === 'Month' && <span className="text-[10px] text-muted-foreground">{items.length} items</span>}</div>
            {(view === 'Month' ? items.slice(0, 3) : items).map(r => <EventChip key={r.id} r={r} onOpen={() => edit(r)} />)}
            {view === 'Month' && items.length > 3 && <button type="button" className="text-[11px] font-medium text-azure" onClick={() => { setDate(day); setView('Day'); }}>+{items.length - 3} more</button>}
          </div>; })}
        </div>
      </div>

      <aside className="rounded-xl border border-border bg-card p-4" aria-label="Up next">
        <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="min-w-0"><h3 className="text-base font-bold">Up next</h3><p className="text-xs text-muted-foreground">{todayCount} today · {next.length} in range{urgent ? ` · ${urgent} need attention` : ''}</p></div>
          <div className="w-40"><Choice label="Time frame" value={range} options={[...UPCOMING_RANGES]} onChange={v => setRange(v as UpcomingRange)} /></div>
        </div>
        <ol className="max-h-[36rem] space-y-2 overflow-y-auto">
          {next.map((r, i) => { const t = calendarType(r); const flag = CALENDAR_TYPES[t].rank === 0 || r.priority === 'High'; const first = i === 0 || next[i - 1]?.date !== r.date; return <li key={r.id}>
            {first && <p className="mb-1 mt-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground first:mt-0">{whenLabel(r.date, TODAY)}{whenLabel(r.date, TODAY).startsWith('In') || ['Today', 'Tomorrow'].includes(whenLabel(r.date, TODAY)) ? ` · ${format(parseISO(r.date), 'EEE d MMM')}` : ''}</p>}
            <button type="button" onClick={() => edit(r)} style={tone(t)} className="w-full rounded-lg border border-border border-l-4 border-l-(--tone) bg-background/60 p-3 text-left transition hover:bg-accent">
              <div className="mb-1 flex flex-wrap items-center gap-1.5"><TypeBadge type={t} />{flag && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-destructive"><AlertTriangle className="size-3" aria-hidden />Priority</span>}</div>
              <p className="text-sm font-semibold leading-snug">{r.title}</p>
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                {timeOf(r) && <span className="inline-flex items-center gap-1"><Clock className="size-3" aria-hidden />{timeOf(r)}</span>}
                <span className="inline-flex items-center gap-1"><MapPin className="size-3" aria-hidden />{r.project}</span>
                {r.person && <span className="inline-flex items-center gap-1"><User className="size-3" aria-hidden />{r.person}</span>}
              </div>
            </button>
          </li>; })}
          {!next.length && <li className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">Nothing coming up in this time frame.</li>}
        </ol>
        <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-3">{['Google Calendar', 'Outlook Calendar'].map(x => <span key={x} className="flex items-center gap-2 text-xs text-muted-foreground">{x}<Pill>Not connected</Pill></span>)}</div>
      </aside>
    </div>
  </ModuleFrame>;
}
