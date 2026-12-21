/**
 * The shared kit behind every "Create new …" form: a bottom sheet on phones and a wide dialog on
 * larger screens, big tap-friendly choices, quick date and amount chips, a people list and a
 * live preview. It only changes how values are picked; forms keep sending the same fields.
 */
import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { CalendarDays, Camera, Check, ChevronDown, CircleHelp, FileUp, Paperclip, Search, UserPlus, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { SOFT_TONE, type Tone } from '@/components/app/primitives';
import { cn } from '@/lib/utils';
import { FIELD_HELP_EVENT } from '@/lib/record-highlight';
import { chipDate, chipFor, DATE_CHIPS, formatAuDate, formatMoneyInput, fromIsoDay, initialsOf, MONEY_CHIPS, moneyChipLabel, NOTES_LIMIT, notesHint, parseMoneyInput, toIsoDay, type DateChip } from '@/lib/form-kit';


/** Bottom sheet on phones, centred wide dialog from tablet up. Title, one helper line, scrolling body, sticky footer. */
export function FormSheet({ open, onClose, title, helper, onSubmit, formRef, bodyRef, children, preview, footer, locked = false }: {
  open: boolean; onClose: () => void; title: string; helper: string; onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  formRef?: RefObject<HTMLFormElement | null>; bodyRef?: RefObject<HTMLDivElement | null>; children: ReactNode; preview?: ReactNode; footer: ReactNode; locked?: boolean;
}) {
  const body = useRef<HTMLDivElement | null>(null);
  return <DialogPrimitive.Root open={open} onOpenChange={value => { if (!value && !locked) onClose(); }}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/60 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        data-form-sheet
        onOpenAutoFocus={event => {
          // Focus lands on the first field, not the close button.
          const first = body.current?.querySelector<HTMLElement>('[data-autofocus], input:not([type="hidden"]):not([type="file"]):not([disabled]), textarea:not([disabled])');
          if (first) { event.preventDefault(); first.focus({ preventScroll: true }); }
        }}
        className="fixed inset-x-0 bottom-0 z-50 flex max-h-[94dvh] flex-col rounded-t-2xl border-t border-border bg-background shadow-lg outline-none duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-6 sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[min(92dvh,54rem)] sm:w-[min(60rem,calc(100vw-2rem))] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:border"
      >
        <TooltipProvider delayDuration={150}>
          <form ref={formRef} noValidate onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
            <header className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 border-b border-border px-4 pb-3 pt-4 sm:px-6">
              <div className="min-w-0">
                <span aria-hidden="true" className="mx-auto mb-3 block h-1 w-10 rounded-full bg-border sm:hidden" />
                <DialogPrimitive.Title className="text-lg font-semibold tracking-tight">{title}</DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-1 text-sm text-muted-foreground">{helper}</DialogPrimitive.Description>
              </div>
              <DialogPrimitive.Close asChild><Button type="button" variant="ghost" size="icon" aria-label="Close"><X /></Button></DialogPrimitive.Close>
            </header>
            <div ref={node => { body.current = node; if (bodyRef) bodyRef.current = node; }} data-record-form-dialog className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
              <div className={cn('grid gap-5', preview && 'lg:grid-cols-[minmax(0,1fr)_17rem] lg:gap-8')}>
                {preview && <aside aria-label="What this will look like" className="min-w-0 lg:order-2"><div className="lg:sticky lg:top-0"><p className="mb-2 text-xs font-medium text-muted-foreground">What this will look like</p>{preview}</div></aside>}
                <div className="min-w-0 space-y-6">{children}</div>
              </div>
            </div>
            <footer className="flex items-center justify-end gap-2 border-t border-border bg-background px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:rounded-b-xl sm:px-6">{footer}</footer>
          </form>
        </TooltipProvider>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>;
}
/** Quiet Cancel beside one large primary button; the button is disabled only while saving. */
export function FormActions({ onCancel, label, busyLabel = 'Saving…', busy = false, blocked, extra }: { onCancel: () => void; label: string; busyLabel?: string; busy?: boolean; blocked?: string | null | undefined; extra?: ReactNode }) {
  return <>
    {blocked && <p role="status" className="mr-auto min-w-0 text-xs text-muted-foreground">{blocked}</p>}
    {extra}
    <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
    <Button type="submit" size="lg" disabled={busy || Boolean(blocked)} className="h-12 min-w-0 flex-1 bg-azure px-6 text-base text-azure-foreground hover:bg-azure/90 sm:min-w-44 sm:flex-none">{busy ? busyLabel : label}</Button>
  </>;
}

export function Section({ title, children, note }: { title: string; children: ReactNode; note?: string }) {
  return <section className="space-y-4"><div className="flex items-baseline justify-between gap-3"><h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>{note && <span className="text-xs text-muted-foreground">{note}</span>}</div>{children}</section>;
}

/** Optional fields stay folded away so the first screen is only what matters. */
export function MoreDetails({ open, onOpenChange, children, label = 'More details' }: { open: boolean; onOpenChange: (open: boolean) => void; children: ReactNode; label?: string }) {
  const id = useId();
  return <section className="rounded-xl border border-border">
    <button type="button" aria-expanded={open} aria-controls={id} onClick={() => onOpenChange(!open)} className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-xl px-4 text-left text-sm font-medium hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span>{label} <span className="font-normal text-muted-foreground">· optional</span></span><ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', open && 'rotate-180')} />
    </button>
    {open && <div id={id} className="space-y-5 border-t border-border p-4">{children}</div>}
  </section>;
}

/** The "?" beside a label: a tooltip with a mouse, a small info line under the label on touch screens. */
function FieldHelp({ label, hint, detail }: { label: string; hint: string; detail?: string | undefined }) {
  const [open, setOpen] = useState(false);
  return <>
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" aria-label={`Help with ${label}`} aria-expanded={open} className="grid h-6 w-6 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={event => { setOpen(value => !value); event.currentTarget.dispatchEvent(new CustomEvent(FIELD_HELP_EVENT, { bubbles: true })); }}>
          <CircleHelp className="h-4 w-4" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-64 leading-relaxed pointer-coarse:hidden"><p>{hint}</p>{detail && <p className="mt-1 opacity-80">{detail}</p>}</TooltipContent>
    </Tooltip>
    {open && <p data-field-info className="order-last hidden w-full text-xs leading-relaxed text-muted-foreground pointer-coarse:block">{hint}{detail ? ` ${detail}` : ''}</p>}
  </>;
}
export function Field({ label, htmlFor, required, hint, detail, error, children, className }: {
  label: string; htmlFor?: string; required?: boolean; hint?: string | undefined; detail?: string | undefined; error?: string | null | undefined; children: ReactNode; className?: string;
}) {
  return <div data-guide-field={label} className={cn('min-w-0 space-y-2', className)}>
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {htmlFor ? <label htmlFor={htmlFor} className="text-sm font-medium">{label}</label> : <span className="text-sm font-medium">{label}</span>}
      {required && <span className="rounded bg-azure/10 px-1.5 py-0.5 text-[0.6875rem] font-medium text-foreground">Required</span>}
      {hint && <span className="ml-auto flex"><FieldHelp label={label} hint={hint} detail={detail} /></span>}
    </div>
    {children}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}

export type CardOption = { value: string; label: string; icon?: LucideIcon; tone?: Tone; hint?: string };
/** One choice out of a few: big cards (icon, label, one-line hint) or a compact segmented row. */
export function ChoiceCards({ label, value, options, onChange, variant = 'cards', columns = 'grid-cols-2 sm:grid-cols-3', disabled = false }: {
  label: string; value: string; options: CardOption[]; onChange: (value: string) => void; variant?: 'cards' | 'segmented'; columns?: string; disabled?: boolean;
}) {
  const group = useRef<HTMLDivElement>(null);
  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const step = ['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    if (!next) return;
    onChange(next.value);
    group.current?.querySelectorAll<HTMLButtonElement>('[role="radio"]')[(index + step + options.length) % options.length]?.focus();
  };
  const focusable = options.some(option => option.value === value) ? value : options[0]?.value;
  return <div ref={group} role="radiogroup" aria-label={label} className={variant === 'segmented' ? 'flex flex-wrap gap-2' : cn('grid gap-2', columns)}>
    {options.map((option, index) => {
      const selected = option.value === value; const Icon = option.icon;
      return <button key={option.value} type="button" role="radio" aria-checked={selected} disabled={disabled} tabIndex={option.value === focusable ? 0 : -1}
        onClick={() => onChange(option.value)} onKeyDown={event => move(event, index)}
        className={cn('flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60',
          variant === 'segmented' ? 'min-h-11 px-3.5 py-2' : 'min-h-14 px-3 py-2.5',
          selected ? 'border-azure bg-azure/10 font-semibold ring-1 ring-azure' : 'border-border bg-card hover:border-azure/50')}>
        {Icon ? <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-lg', SOFT_TONE[option.tone ?? 'info'])}><Icon className="h-4 w-4" /></span> : option.tone ? <span aria-hidden="true" className={cn('h-2.5 w-2.5 shrink-0 rounded-full', DOT[option.tone])} /> : null}
        <span className="min-w-0 flex-1"><span className="block break-words">{option.label}</span>{option.hint && <span className="mt-0.5 block text-xs font-normal leading-snug text-muted-foreground">{option.hint}</span>}</span>
        {selected && <Check aria-hidden="true" className="h-4 w-4 shrink-0 text-azure" />}
      </button>;
    })}
  </div>;
}
const DOT: Record<Tone, string> = { good: 'bg-chart-5', warn: 'bg-construction', bad: 'bg-destructive', info: 'bg-azure', muted: 'bg-muted-foreground', accent: 'bg-chart-4' };

const chipClass = (on: boolean) => cn('min-h-11 cursor-pointer rounded-full border px-3.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'border-azure bg-azure/10 font-semibold' : 'border-border bg-card hover:border-azure/50');

/** Quick chips first, a calendar for anything else, and the chosen day written the Australian way. */
export function DateField({ label, value, onChange, today, chips = DATE_CHIPS }: { label: string; value: string; onChange: (value: string) => void; today: Date; chips?: readonly DateChip[] }) {
  const [open, setOpen] = useState(false);
  const active = chipFor(value, today);
  const selected = fromIsoDay(value);
  return <div className="space-y-2">
    <div role="group" aria-label={`${label} quick choices`} className="flex flex-wrap gap-2">
      {chips.map(chip => <button key={chip} type="button" aria-pressed={active === chip} onClick={() => onChange(chipDate(chip, today))} className={chipClass(active === chip)}>{chip}</button>)}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild><button type="button" aria-label={`${label}: pick a date`} className={cn(chipClass(Boolean(value) && !active), 'inline-flex items-center gap-2')}><CalendarDays className="h-4 w-4" />{value && !active ? formatAuDate(value) : 'Pick a date'}</button></PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0"><Calendar mode="single" {...(selected ? { selected, defaultMonth: selected } : { defaultMonth: today })} onSelect={day => { if (day) { onChange(toIsoDay(day)); setOpen(false); } }} /></PopoverContent>
      </Popover>
    </div>
    <p aria-live="polite" className="text-sm text-muted-foreground">{value ? <><span className="font-medium text-foreground">{formatAuDate(value)}</span>{active && active !== 'No date' ? ` · ${active}` : ''}</> : 'No date set'}</p>
  </div>;
}

/** Dollars with a $ sign and thousands separators; an empty amount shows a placeholder, never "0". */
export function MoneyField({ id, label, value, onChange, disabled = false }: { id: string; label: string; value: number; onChange: (value: number) => void; disabled?: boolean }) {
  const [text, setText] = useState(() => formatMoneyInput(value));
  useEffect(() => { setText(current => (parseMoneyInput(current) === value ? current : formatMoneyInput(value))); }, [value]);
  return <div className="space-y-2">
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-base text-muted-foreground">$</span>
      <Input id={id} aria-label={label} inputMode="decimal" autoComplete="off" placeholder="0" disabled={disabled} value={text} className="h-11 pl-7 text-base tabular-nums"
        onChange={event => { const raw = event.target.value.replace(/[^\d.,kKmM]/g, ''); setText(raw); onChange(parseMoneyInput(raw)); }}
        onBlur={() => setText(formatMoneyInput(parseMoneyInput(text)))} />
    </div>
    <div role="group" aria-label={`${label} quick add`} className="flex flex-wrap gap-2">
      {MONEY_CHIPS.map(amount => <button key={amount} type="button" disabled={disabled} onClick={() => onChange(value + amount)} className={chipClass(false)}>{moneyChipLabel(amount)}</button>)}
      {value > 0 && <button type="button" disabled={disabled} onClick={() => onChange(0)} className={cn(chipClass(false), 'text-muted-foreground')}>Clear</button>}
    </div>
  </div>;
}

export type PickerEntry = { name: string; sub?: string; group?: 'People' | 'Companies' };
/** A searchable list of people and companies with initials, "Unassigned", and "+ Invite new" at the bottom. */
export function PersonPicker({ label, value, onChange, entries, none = 'Unassigned', inviteNote = 'They are not invited yet. Send their invitation from Users.', addLabel = '+ Invite new', search = 'Search people and companies' }: {
  label: string; value: string; onChange: (value: string) => void; entries: PickerEntry[]; none?: string | null; inviteNote?: string; addLabel?: string | null; search?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [inviting, setInviting] = useState(false);
  const [name, setName] = useState('');
  const matches = useMemo(() => { const term = query.trim().toLowerCase(); return entries.filter(entry => `${entry.name} ${entry.sub ?? ''}`.toLowerCase().includes(term)).slice(0, 6); }, [entries, query]);
  const chosen = entries.find(entry => entry.name === value);
  const empty = !value || value === none;
  const pick = (next: string) => { onChange(next); setOpen(false); setInviting(false); setQuery(''); };
  return <div className="space-y-2">
    <button type="button" aria-label={label} aria-expanded={open} onClick={() => setOpen(current => !current)} className="flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border border-border bg-card px-3 text-left hover:border-azure/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-full text-[0.6875rem] font-semibold', empty ? 'bg-muted text-muted-foreground' : 'bg-azure/10 text-azure')}>{empty ? '–' : initialsOf(value)}</span>
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{empty ? none ?? 'Choose…' : value}</span>{chosen?.sub && <span className="block truncate text-xs text-muted-foreground">{chosen.sub}</span>}</span>
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{open ? 'Close' : 'Change'}</span>
    </button>
    {open && <div className="rounded-xl border border-border bg-card p-2">
      {!inviting ? <>
        <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={`Search ${label.toLowerCase()}`} placeholder={search} value={query} onChange={event => setQuery(event.target.value)} className="h-11 pl-9" onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); const first = matches[0]; if (first) pick(first.name); } }} /></div>
        <ul role="listbox" aria-label={`${label} choices`} className="mt-2 space-y-1">
          {none && !query && <li><button type="button" role="option" aria-selected={empty} onClick={() => pick(none)} className={rowClass(empty)}><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted text-xs text-muted-foreground">–</span><span className="text-sm">{none}</span></button></li>}
          {matches.map(entry => <li key={`${entry.group}:${entry.name}`}><button type="button" role="option" aria-selected={entry.name === value} onClick={() => pick(entry.name)} className={rowClass(entry.name === value)}>
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-azure/10 text-[0.6875rem] font-semibold text-azure">{initialsOf(entry.name)}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{entry.name}</span>{entry.sub && <span className="block truncate text-xs text-muted-foreground">{entry.sub}</span>}</span>
            {entry.name === value && <Check className="h-4 w-4 shrink-0 text-azure" />}
          </button></li>)}
          {!matches.length && <li className="px-2 py-3 text-sm text-muted-foreground">No one matches “{query}”.</li>}
        </ul>
        {addLabel && <button type="button" onClick={() => { setInviting(true); setName(query); }} className="mt-1 flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg border-t border-border px-2 text-left text-sm font-medium text-foreground hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-dashed border-azure text-azure"><UserPlus className="h-4 w-4" /></span>{addLabel}</button>}
      </> : <div className="space-y-2 p-1">
        <Input autoFocus aria-label="Name of the new person or company" placeholder="Their name or company" value={name} onChange={event => setName(event.target.value)} className="h-11" onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); if (name.trim()) pick(name.trim()); } }} />
        <p className="text-xs text-muted-foreground">{inviteNote}</p>
        <div className="flex gap-2"><Button type="button" size="sm" disabled={!name.trim()} onClick={() => pick(name.trim())}>Use this name</Button><Button type="button" size="sm" variant="ghost" onClick={() => setInviting(false)}>Back to list</Button></div>
      </div>}
    </div>}
  </div>;
}
const rowClass = (on: boolean) => cn('flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', on ? 'bg-azure/10' : 'hover:bg-surface');

/** Short notes with a running character count; "Add photo / file" where the item keeps files. */
export function NotesField({ id, label, value, onChange, placeholder, limit = NOTES_LIMIT, fileName, onFile }: {
  id: string; label: string; value: string; onChange: (value: string) => void; placeholder?: string; limit?: number; fileName?: string | undefined; onFile?: ((file: File | null) => void) | undefined;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return <div className="space-y-2">
    <Textarea id={id} aria-label={label} rows={3} maxLength={limit} placeholder={placeholder} value={value} onChange={event => onChange(event.target.value)} className="min-h-24 text-base" />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="text-xs text-muted-foreground">{notesHint(value, limit)}</span>
      {onFile && <span className="flex min-w-0 items-center gap-2">
        {fileName && <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs"><Paperclip className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{fileName}</span><button type="button" aria-label="Remove file" onClick={() => onFile(null)} className="cursor-pointer text-muted-foreground hover:text-foreground"><X className="h-3.5 w-3.5" /></button></span>}
        <input ref={picker} type="file" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
        <Button type="button" variant="outline" size="sm" onClick={() => picker.current?.click()}><Paperclip /> Add photo / file</Button>
      </span>}
    </div>
  </div>;
}

/** Photo first: one large button that opens the camera on a phone, or the file chooser elsewhere. */
export function PhotoField({ label, src, onPhoto, fallback }: { label: string; src?: string | undefined; onPhoto: (file: File | null) => void; fallback?: ReactNode }) {
  const camera = useRef<HTMLInputElement>(null);
  return <div className="space-y-2">
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { onPhoto(event.target.files?.[0] ?? null); event.target.value = ''; }} />
    {src ? <div className="relative overflow-hidden rounded-xl border border-border"><img src={src} alt="Chosen photo" width={640} height={360} className="h-44 w-full object-cover" /><div className="absolute bottom-2 right-2 flex gap-2"><Button type="button" size="sm" variant="secondary" onClick={() => camera.current?.click()}><Camera /> Retake</Button><Button type="button" size="sm" variant="secondary" onClick={() => onPhoto(null)}>Remove</Button></div></div>
      : <>{fallback}<button type="button" aria-label={label} onClick={() => camera.current?.click()} className="flex min-h-24 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-azure/50 bg-azure/5 px-4 py-5 text-sm font-medium hover:border-azure focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="grid h-11 w-11 place-items-center rounded-full bg-azure text-azure-foreground"><Camera className="h-5 w-5" /></span>Take or choose a photo</button></>}
  </div>;
}

/** File first: drop it, choose it, or photograph it. */
export function FileDrop({ file, onFile, accept, problem }: { file: { name: string; detail?: string } | null; onFile: (file: File | null) => void; accept?: string | undefined; problem?: string | null | undefined }) {
  const chooser = useRef<HTMLInputElement>(null); const camera = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return <div className="space-y-2">
    <input ref={chooser} type="file" {...(accept ? { accept } : {})} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
    <input ref={camera} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={event => { onFile(event.target.files?.[0] ?? null); event.target.value = ''; }} />
    <div onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); setOver(false); const dropped = event.dataTransfer.files[0]; if (dropped) onFile(dropped); }}
      className={cn('rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors', over ? 'border-azure bg-azure/10' : file ? 'border-border bg-surface' : 'border-azure/50 bg-azure/5')}>
      {file ? <div className="flex items-center gap-3 text-left"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-azure/10 text-azure"><FileUp className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block break-words text-sm font-semibold">{file.name}</span>{file.detail && <span className="block text-xs text-muted-foreground">{file.detail}</span>}</span><Button type="button" variant="outline" size="sm" onClick={() => chooser.current?.click()}>Change</Button></div>
        : <><p className="text-sm font-medium">Drop a file here</p><p className="mt-1 text-xs text-muted-foreground">or</p><div className="mt-3 flex flex-wrap justify-center gap-2"><Button type="button" data-autofocus onClick={() => chooser.current?.click()}><FileUp /> Choose a file</Button><Button type="button" variant="outline" onClick={() => camera.current?.click()}><Camera /> Take a photo</Button></div></>}
    </div>
    {problem && <p role="alert" className="text-sm text-destructive">{problem}</p>}
  </div>;
}

/** Wraps the same card the main page shows, so people see the result while they type. */
export function PreviewCard({ children }: { children: ReactNode }) {
  return <div data-testid="form-preview" className="pointer-events-none select-none">{children}</div>;
}
