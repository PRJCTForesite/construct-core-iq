import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { AlertTriangle, ArrowDown, ArrowUp, Building, Building2, CalendarCheck, CircleDot, Construction, Flame, Hammer, Home, Mail, MessageSquare, Minus, Package, Pause, PencilRuler, Phone, Play, Plus, ShieldAlert, Shapes, Store, Truck, Users2, X, FileText, FileSignature, ClipboardList, Image as ImageIcon, FolderOpen, type LucideIcon } from "lucide-react";
import { RecordWalkthrough, FIELD_DETAILS, FIELD_HINTS } from '@/components/app/RecordWalkthrough';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DOCUMENT_PORTAL_CATEGORIES } from "@/content/client-portal";
import { TASK_STATES, PROJECT_NAMES, type PlatformRecord, type RecordKind } from "@/content/platform";
import { usePlatform } from "./PlatformProvider";
import { isLiveKind, liveTaskProject } from '@/lib/services/liveRecordService';
import { clampWeight, weightedProgress, canSignOff } from '@/content/workflow';
import { useUsers } from '@/components/users/UsersProvider';
import { prepareRecordForSave } from '@/content/record-editing';
import { CommunicationApps } from './CommunicationApps';
import { COMMUNICATION_APPS, communicationDraftLink } from '@/content/communication-apps';
import { clashesForRecord, timeOf } from '@/content/calendar';
import { apiErrorDetail, isApiErrorCode } from '@/lib/api/apiClient';
import { ChoiceCards, DateField, Field, FileDrop, FormActions, FormSheet, MoneyField, MoreDetails, NotesField, PersonPicker, PhotoField, Section, type CardOption, type PickerEntry } from '@/components/forms/FormKit';
import { PRIORITY_TONE, RecordPreview, statusTone } from '@/components/forms/RecordPreview';
import { DOCUMENT_TYPE_CARDS, OTHER_DOCUMENT_CATEGORIES, documentCard, fromIsoDay, guessDocumentCategory, readLastChoice, recordIssues, rememberChoice, titleFromFileName, toIsoDay } from '@/lib/form-kit';
import { announceCreated, viewRecord } from '@/lib/record-highlight';
import { formatBytes } from '@/lib/services/documentFiles';
import { DefectPhoto } from '@/components/app/DefectPhoto';

/** Sample records live around this day, so "Today" in sample mode means the sample today. */
const SAMPLE_TODAY = '2026-10-14';
const MODULE: Record<RecordKind, string> = { Task: "Tasks", Project: "Projects", Defect: "Defects", Document: "Documents", Communication: "Communications", Variation: "Financials", Client: "Clients", Trade: "Trades", Event: "Calendar" };
const TITLE_LABEL: Record<RecordKind, string> = { Project: 'Project name', Task: 'Task title', Defect: 'What’s wrong?', Document: 'Document title', Communication: 'Subject / title', Variation: 'Title', Client: 'Client name', Trade: 'Trade or company name', Event: 'Event title' };
const TITLE_PLACEHOLDER: Record<RecordKind, string> = { Project: 'e.g. Smith Residence', Task: 'e.g. Book waterproofing inspection', Defect: 'e.g. Cracked tile in ensuite', Document: 'e.g. Ground floor plan', Communication: 'e.g. Tile selection call', Variation: 'e.g. Kitchen cabinetry change', Client: 'e.g. Sarah Mitchell', Trade: 'e.g. Brightside Electrical', Event: 'e.g. Slab inspection' };
const HELPER: Record<RecordKind, string> = {
  Project: 'Just a name gets you started. Everything else can be added later.', Task: 'Say what needs doing and who is doing it.', Defect: 'Snap a photo, say what’s wrong and who fixes it.',
  Document: 'Choose the file first; we fill in what we can.', Communication: 'Log a call, message or email against a project.', Variation: 'Record a variation or claim against a project.',
  Client: 'Add a client so they can be linked to projects.', Trade: 'Add a trade or supplier you work with.', Event: 'Put a meeting, inspection or delivery on the calendar.',
};
const PROJECT_TYPES: CardOption[] = [
  { value: 'House', label: 'House', icon: Home }, { value: 'Townhouses', label: 'Townhouses', icon: Building2 }, { value: 'Apartments', label: 'Apartments', icon: Building },
  { value: 'Commercial', label: 'Commercial', icon: Store }, { value: 'Fit-out', label: 'Fit-out', icon: Hammer }, { value: 'Civil', label: 'Civil', icon: Construction }, { value: 'Other', label: 'Other', icon: Shapes },
];
const PROJECT_STATUS: CardOption[] = [{ value: 'Planning', label: 'Planning', icon: PencilRuler, tone: 'warn' }, { value: 'Active', label: 'Active', icon: Play, tone: 'good' }, { value: 'On hold', label: 'On hold', icon: Pause, tone: 'muted' }];
const PRIORITIES: CardOption[] = [
  { value: 'Low', label: 'Low', icon: ArrowDown, tone: 'muted', hint: 'When there’s time' }, { value: 'Medium', label: 'Medium', icon: Minus, tone: 'info', hint: 'This week' },
  { value: 'High', label: 'High', icon: ArrowUp, tone: 'warn', hint: 'Next in line' }, { value: 'Critical', label: 'Critical', icon: Flame, tone: 'bad', hint: 'Stops work' },
];
const SEVERITIES: CardOption[] = [
  { value: 'Low', label: 'Low', icon: CircleDot, tone: 'muted', hint: 'Cosmetic' }, { value: 'Medium', label: 'Medium', icon: AlertTriangle, tone: 'info', hint: 'Needs fixing' },
  { value: 'High', label: 'High', icon: ShieldAlert, tone: 'warn', hint: 'Affects handover' }, { value: 'Critical', label: 'Critical', icon: Flame, tone: 'bad', hint: 'Safety or structure' },
];
const EVENT_ICONS: Record<string, LucideIcon> = { Meeting: Users2, Inspection: CalendarCheck, 'Task Due Date': ClipboardList, 'Trade Booking': Hammer, Delivery: Truck, 'Permit Expiration': FileSignature, Call: Phone, Message: MessageSquare, Email: Mail };
const DOCUMENT_ICONS: Record<string, LucideIcon> = { Drawing: PencilRuler, Contract: FileSignature, Report: FileText, Photo: ImageIcon, Other: FolderOpen };
const LOCATIONS = ['Ground floor', 'Level 1', 'Level 2', 'Kitchen', 'Bathroom', 'Ensuite', 'Laundry', 'Living room', 'Garage', 'Roof', 'External'];
const statusCards = (list: string[]): CardOption[] => list.map(value => ({ value, label: value, tone: statusTone(value) }));

export function RecordEditor() {
  const { editing, edit, save, remove, records, can, role, liveData, saveError } = usePlatform();
  const { users } = useUsers();
  const [draft, setDraft] = useState<PlatformRecord | null>(null);
  const [more, setMore] = useState(false);
  const [tried, setTried] = useState(false);
  const [otherDocument, setOtherDocument] = useState(false);
  const [checkItem, setCheckItem] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const ids = useId();
  const isNew = Boolean(editing) && !records.some(r => r.id === editing?.id);
  const editingId = editing?.id;
  useEffect(() => {
    setTried(false); setCheckItem('');
    if (!editing) { setDraft(null); return; }
    const fresh = !records.some(r => r.id === editing.id);
    setMore(!fresh);
    setOtherDocument(editing.kind === 'Document' && documentCard(editing.category) === 'Other' && !fresh);
    if (!fresh) { setDraft(editing); return; }
    // Smart defaults for a new item: today's date, the last person chosen, a sensible status.
    const database = isLiveKind(editing.kind) && liveData.status !== 'off' && liveData.status !== 'unconfigured';
    const today = database ? toIsoDay(new Date()) : SAMPLE_TODAY;
    const last = ['Task', 'Defect'].includes(editing.kind) ? readLastChoice(`${editing.kind}:person`) : '';
    setDraft({
      ...editing,
      ...(editing.kind === 'Project' ? { startDate: editing.startDate || today, date: database ? editing.date : '' } : { date: editing.date || today }),
      ...(editing.kind === 'Task' && !editing.priority ? { priority: 'Medium' } : {}),
      ...(editing.kind === 'Defect' && editing.category === 'Defect' ? { category: 'Medium' } : {}),
      ...(editing.kind === 'Document' && editing.category === 'Document' ? { category: 'Drawings' } : {}),
      ...(editing.kind === 'Event' && editing.category === 'Event' ? { category: 'Meeting' } : {}),
      ...(last ? { person: last } : {}),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-seed only when a different record is opened
  }, [editingId]);
  const people = useMemo<PickerEntry[]>(() => [
    ...users.filter(user => !['Client', 'Guest'].includes(user.role)).map(user => ({ name: user.name, sub: `${user.role} · ${user.organisation}`, group: 'People' as const })),
    ...records.filter(r => r.kind === 'Trade').map(r => ({ name: r.title, sub: r.category && r.category !== 'Trade' ? `${r.category} · Company` : 'Company', group: 'Companies' as const })),
  ], [users, records]);
  if (!draft) return null;
  const kind = draft.kind;
  const module = MODULE[kind];
  const update = (key: keyof PlatformRecord, value: PlatformRecord[keyof PlatformRecord]) => setDraft(d => (d ? { ...d, [key]: value } : d));
  // Database mode: only fields stored by the Foresite server are offered, so nothing is silently lost.
  // The first live load is still running: database fields are shown, but no project can be chosen or saved yet.
  const loadingLive = isLiveKind(kind) && liveData.status === 'connecting';
  const inDatabase = isLiveKind(kind) && (loadingLive || liveData.status === 'live' || (liveData.status === 'error' && Boolean(liveData.lastSynced)));
  const sampleOnly = !inDatabase;
  const today = fromIsoDay(inDatabase ? toIsoDay(new Date()) : SAMPLE_TODAY) ?? new Date();
  const liveProjects = records.filter(r => r.kind === 'Project' && r.remote).map(r => r.title);
  const needsProject = inDatabase && kind === 'Task' && !liveTaskProject(liveData.status, liveProjects, draft.project).canSave;
  const projectOptions = inDatabase
    ? [...new Set([...liveProjects, ...(draft.project && !isNew ? [draft.project] : [])])]
    : [...new Set([...PROJECT_NAMES, ...records.filter(r => r.kind === 'Project').map(r => r.title), draft.project].filter(Boolean))];
  const issues = recordIssues(draft, { requireProject: needsProject || (inDatabase && kind === 'Task'), projects: projectOptions });
  const shown = (key: keyof typeof issues) => (tried ? issues[key] : undefined);
  const communicationApp = COMMUNICATION_APPS.find(app => app.name === draft.category);
  const draftLink = communicationApp ? communicationDraftLink(communicationApp.id, communicationApp.type === 'Email' ? draft.email : draft.phone, draft.title, draft.notes) : null;
  const eventClashes = kind === 'Event' ? clashesForRecord(records, draft) : [];
  const saveDetail = apiErrorDetail(saveError);
  const upgradeRequired = isApiErrorCode(saveError, 402, 'upgrade_required');
  const companyPeopleLimit = isApiErrorCode(saveError, 409, 'company_people_limit');
  const allowed = can(module, isNew ? 'Create' : 'Edit');
  const showMoney = can('Financials');
  const statuses = kind === 'Task' ? TASK_STATES
    : kind === 'Defect' ? ["Reported", "Assigned", "In Progress", "Rectified", "Awaiting Approval", "Awaiting Inspection", "Awaiting Client Review", "Rejected", ...(canSignOff(role) ? ['Closed'] : [])]
    : kind === 'Variation' ? ["Draft", "Awaiting approval", "Approved", "Sent", "Overdue", "Paid"]
    : ["Active", "Pending", "Current", "Awaiting approval", "Completed", "Archived", "Read", "Unread"];
  const help = (label: string) => ({ hint: FIELD_HINTS[label] ?? `Enter or choose the ${label.toLowerCase()}.`, detail: FIELD_DETAILS[label] });
  const id = (name: string) => `${ids}-${name}`;
  const text = (key: 'title' | 'address' | 'email' | 'phone' | 'revision' | 'tags' | 'dependencies' | 'responsible' | 'notified' | 'category' | 'induction' | 'location', label: string, options: { type?: string; placeholder?: string; required?: boolean; error?: string | undefined; list?: string[]; inputMode?: 'tel' | 'email' | 'text'; maxLength?: number } = {}) => (
    <Field key={key} label={label} htmlFor={id(key)} {...help(label)} {...(options.required ? { required: true } : {})} error={options.error}>
      <Input id={id(key)} type={options.type ?? 'text'} {...(options.inputMode ? { inputMode: options.inputMode } : {})} placeholder={options.placeholder} maxLength={options.maxLength ?? 160} autoComplete="off" value={String(draft[key] ?? '')} aria-invalid={Boolean(options.error)} {...(options.list ? { list: id(`${key}-list`) } : {})} className="h-11 text-base" onChange={event => update(key, event.target.value)} />
      {options.list && <datalist id={id(`${key}-list`)}>{options.list.map(item => <option key={item} value={item} />)}</datalist>}
    </Field>
  );
  const date = (key: 'date' | 'startDate' | 'insurance' | 'licence', label: string, error?: string | undefined) => (
    <Field label={label} {...help(label)} error={error}><DateField label={label} value={draft[key] ?? ''} today={today} onChange={value => update(key, value)} /></Field>
  );
  const person = (label: string, entries: PickerEntry[] = people, key: 'person' | 'client' = 'person', none: string | null = 'Unassigned') => (
    <Field label={label} {...help(label)}><PersonPicker label={label} value={draft[key] ?? ''} entries={entries} none={none} onChange={value => { update(key, value); if (key === 'person') rememberChoice(`${kind}:person`, value); }} /></Field>
  );
  const status = (variant: 'cards' | 'segmented' = 'segmented', list = statuses) => (
    <Field label="Status" {...help('Status')}><ChoiceCards label="Status" variant={variant} value={draft.status} options={statusCards([...new Set([...list, draft.status])])} onChange={value => update('status', value)} /></Field>
  );
  const notes = (label: string, placeholder: string, withFile = false) => (
    <Field label={label} htmlFor={id('notes')} {...help(label)}><NotesField id={id('notes')} label={label} value={draft.notes} placeholder={placeholder} limit={kind === 'Communication' ? 2000 : 500} onChange={value => update('notes', value)} {...(withFile ? { fileName: draft.attachment, onFile: (file: File | null) => update('attachment', file?.name ?? '') } : {})} /></Field>
  );
  const projectField = kind === 'Project' ? null : (
    <Field label="Project" {...help('Project')} {...(inDatabase && kind === 'Task' ? { required: true } : {})} error={loadingLive ? undefined : shown('project')}>
      {loadingLive ? <Input aria-label="Project" aria-busy="true" disabled readOnly value="Loading projects…" className="h-11" />
        : projectOptions.length <= 6 ? <ChoiceCards label="Project" variant="segmented" value={draft.project} options={projectOptions.map(value => ({ value, label: value }))} onChange={value => update('project', value)} />
        : <PersonPicker label="Project" value={draft.project} none={null} addLabel={null} search="Search projects" entries={projectOptions.map(name => ({ name }))} onChange={value => update('project', value)} />}
      {needsProject && !tried && <p role="status" className="text-sm text-muted-foreground">{loadingLive ? 'Loading your projects…' : liveProjects.length ? 'Choose a project to save this task.' : 'Add a project first, then create its tasks.'}</p>}
    </Field>
  );
  const setPhoto = (file: File | null) => { if (draft.photo?.startsWith('blob:')) URL.revokeObjectURL(draft.photo); update('photo', file ? URL.createObjectURL(file) : ''); };

  const essentials: Record<RecordKind, ReactNode> = {
    Project: <>
      {sampleOnly && person('Client', records.filter(r => r.kind === 'Client').map(r => ({ name: r.title, sub: r.email || 'Client' })), 'client', 'No client yet')}
      {text('address', 'Site address', { placeholder: 'Street, suburb, state', list: [...new Set(records.map(r => r.address ?? '').filter(Boolean))] })}
      {sampleOnly && <Field label="Project type" {...help('Project type')}><ChoiceCards label="Project type" value={draft.category} options={PROJECT_TYPES} columns="grid-cols-2 sm:grid-cols-4" onChange={value => update('category', value)} /></Field>}
      {date('startDate', 'Start date')}
      {date('date', 'Target finish', shown('date'))}
      {showMoney && !draft.remote?.valueHidden && <Field label="Budget" htmlFor={id('amount')} {...help('Budget')}><MoneyField id={id('amount')} label="Budget" value={draft.amount} onChange={value => update('amount', value)} /></Field>}
      <Field label="Status" {...help('Status')}><ChoiceCards label="Status" variant="segmented" value={draft.status} options={[...PROJECT_STATUS, ...(PROJECT_STATUS.some(option => option.value === draft.status) ? [] : statusCards([draft.status]))]} onChange={value => update('status', value)} /></Field>
    </>,
    Task: <>
      {person('Assignee')}
      {date('date', 'Due date')}
      <Field label="Priority" {...help('Priority')}><ChoiceCards label="Priority" value={draft.priority || 'Medium'} options={[...PRIORITIES, ...(draft.priority && !PRIORITIES.some(option => option.value === draft.priority) ? [{ value: draft.priority, label: draft.priority }] : [])]} columns="grid-cols-2 sm:grid-cols-4" onChange={value => update('priority', value)} /></Field>
    </>,
    Defect: <>
      {text('location', 'Location', { placeholder: 'Level and room, e.g. Level 1 · Ensuite', list: LOCATIONS })}
      {person('Trade responsible')}
      <Field label="Severity" {...help('Severity')}><ChoiceCards label="Severity" value={draft.category} options={[...SEVERITIES, ...(SEVERITIES.some(option => option.value === draft.category) ? [] : [{ value: draft.category, label: draft.category, tone: PRIORITY_TONE[draft.category] ?? 'info' as const }])]} columns="grid-cols-2 sm:grid-cols-4" onChange={value => update('category', value)} /></Field>
      {date('date', 'Due date')}
    </>,
    Document: <>
      <Field label="Document type" {...help('Document type')}>
        <ChoiceCards label="Document type" value={otherDocument ? 'Other' : documentCard(draft.category)} options={DOCUMENT_TYPE_CARDS.map(card => ({ value: card.label, label: card.label, icon: DOCUMENT_ICONS[card.label] ?? FolderOpen }))} columns="grid-cols-2 sm:grid-cols-5" onChange={value => { const card = DOCUMENT_TYPE_CARDS.find(item => item.label === value); setOtherDocument(value === 'Other'); if (card) update('category', card.category); }} />
        {(otherDocument || documentCard(draft.category) === 'Other') && <ChoiceCards label="Other document type" variant="segmented" value={draft.category} options={OTHER_DOCUMENT_CATEGORIES.map(value => ({ value, label: value }))} onChange={value => update('category', value)} />}
      </Field>
      {text('revision', 'Revision label', { placeholder: 'Rev A', maxLength: 60 })}
    </>,
    Communication: <>
      {communicationApp?.type === 'Email' ? text('email', 'Recipient email', { type: 'email', inputMode: 'email', placeholder: 'name@example.com' }) : communicationApp && ['sms', 'whatsapp', 'call'].includes(communicationApp.id) ? text('phone', 'Recipient phone (international format)', { type: 'tel', inputMode: 'tel', placeholder: '+61 4xx xxx xxx' }) : text('responsible', 'Recipient / participants', { placeholder: 'Who was involved' })}
      {notes('Message / communication details', 'What was said or agreed')}
      <p className="text-xs text-muted-foreground">Personal account syncing is not connected. Saving logs this communication for the session; it does not send a message.</p>
      {communicationApp?.mode === 'setup' && <p className="border-l-2 border-construction pl-3 text-xs text-muted-foreground">{communicationApp.name} requires verified Foresite sign-in and secure personal account storage before it can be linked.</p>}
    </>,
    Variation: <>
      <Field label="Amount" htmlFor={id('amount')} {...help('Amount')}><MoneyField id={id('amount')} label="Amount" value={draft.amount} onChange={value => update('amount', value)} /></Field>
      {status('segmented')}
      {date('date', 'Date')}
    </>,
    Client: <>{text('email', 'Email', { type: 'email', inputMode: 'email', placeholder: 'name@example.com', error: shown('email') })}{text('phone', 'Phone', { type: 'tel', inputMode: 'tel', placeholder: '04xx xxx xxx' })}</>,
    Trade: <>{text('category', 'Trade type', { placeholder: 'e.g. Electrical', list: ['Electrical', 'Plumbing', 'Carpentry', 'Tiling', 'Painting', 'Roofing', 'Concreting', 'Plastering'] })}{text('email', 'Email', { type: 'email', inputMode: 'email', placeholder: 'name@example.com', error: shown('email') })}{text('phone', 'Phone', { type: 'tel', inputMode: 'tel', placeholder: '04xx xxx xxx' })}</>,
    Event: <>
      <Field label="Event type" {...help('Event type')}><ChoiceCards label="Event type" value={draft.category} options={Object.keys(EVENT_ICONS).map(value => ({ value, label: value, icon: EVENT_ICONS[value] ?? Package }))} columns="grid-cols-2 sm:grid-cols-3" onChange={value => update('category', value)} /></Field>
      {date('date', 'Date')}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Start time" htmlFor={id('time')} {...help('Start time')}><Input id={id('time')} aria-label="Start time" type="time" className="h-11 text-base" value={draft.time ?? timeOf(draft)} onChange={event => update('time', event.target.value)} /></Field>
        <Field label="End time" htmlFor={id('end')} {...help('End time')}><Input id={id('end')} aria-label="End time" type="time" className="h-11 text-base" value={draft.endTime ?? ''} onChange={event => update('endTime', event.target.value)} /></Field>
      </div>
      {person('Assigned party')}
      {draft.category === 'Call' && text('phone', 'Phone number for Call action', { type: 'tel', inputMode: 'tel', placeholder: '04xx xxx xxx' })}
      {draft.category === 'Meeting' && <Field label="Meeting link" htmlFor={id('meeting')} {...help('Meeting link')}><Input id={id('meeting')} aria-label="Meeting link" type="url" inputMode="url" placeholder="https://…" className="h-11 text-base" value={draft.meetingUrl ?? ''} onChange={event => update('meetingUrl', event.target.value)} /><p className="text-xs text-muted-foreground">A valid saved link adds a Join button to Up next.</p></Field>}
      {eventClashes.length > 0 && <div role="alert" className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs"><span className="font-semibold text-destructive">Time clash</span><span className="text-muted-foreground">{draft.person || 'This person'} is already booked for {eventClashes.map(record => record.title).join(', ')} at {timeOf(draft)}. You can still save, or change the time or assigned person.</span></div>}
    </>,
  };

  const weight = <Field label="Weight (%)" htmlFor={id('weight')} {...help('Weight (%)')}>
    <div className="flex gap-2">
      <Button type="button" variant="outline" size="icon" aria-label="Decrease weight" disabled={!can('Tasks', 'Edit')} onClick={() => { const next = { ...draft, weight: clampWeight(draft.weight - 1) }; setDraft(next); if (!isNew) save(next, true); }}><Minus /></Button>
      <Input id={id('weight')} type="number" inputMode="numeric" min={0} max={100} aria-label="Weight (%)" className="h-11 text-base" value={draft.weight} disabled={!can('Tasks', 'Edit')} onChange={event => { const next = { ...draft, weight: clampWeight(Number(event.target.value)) }; setDraft(next); if (!isNew) save(next, true); }} />
      <Button type="button" variant="outline" size="icon" aria-label="Increase weight" disabled={!can('Tasks', 'Edit')} onClick={() => { const next = { ...draft, weight: clampWeight(draft.weight + 1) }; setDraft(next); if (!isNew) save(next, true); }}><Plus /></Button>
    </div>
    <p className="text-xs text-muted-foreground">Project weighted progress: {weightedProgress([...records.filter(r => r.kind === 'Task' && r.project === draft.project && r.id !== draft.id), draft])}%</p>
  </Field>;
  const checklist = draft.checklist ?? [];
  const addCheck = () => { const item = checkItem.trim(); if (!item) return; update('checklist', [...checklist, { text: item, done: false }]); setCheckItem(''); };

  const details: Record<RecordKind, ReactNode> = {
    Project: inDatabase ? <Field label="Completion (%)" htmlFor={id('completion')} hint="Worked out from this project's tasks."><Input id={id('completion')} aria-describedby="completion-source" readOnly disabled value={String(draft.progress)} className="h-11" /><p id="completion-source" className="text-xs text-muted-foreground">Worked out from this project's tasks.</p></Field> : <>
      {person('Project manager')}
      {showMoney && <Field label="Contract value" htmlFor={id('contract')} {...help('Contract value')}><MoneyField id={id('contract')} label="Contract value" value={draft.contractValue ?? 0} onChange={value => update('contractValue', value)} /></Field>}
      {notes('Notes', 'Next milestone or anything the team should know')}
      <Field label="Cover photo" {...help('Cover photo')}><PhotoField label="Cover photo" src={draft.photo} onPhoto={setPhoto} /></Field>
    </>,
    Task: <>
      {status('segmented')}
      {weight}
      {notes(inDatabase ? 'Description' : 'Notes', 'Anything the person doing this should know', sampleOnly)}
      {sampleOnly && <>
        <Field label="Checklist" {...help('Checklist')}>
          {checklist.length > 0 && <ul className="space-y-1.5">{checklist.map((item, index) => <li key={`${index}:${item.text}`} className="flex min-h-11 items-center gap-3 rounded-lg border border-border px-3"><input type="checkbox" aria-label={`Done: ${item.text}`} checked={item.done} onChange={event => update('checklist', checklist.map((entry, at) => at === index ? { ...entry, done: event.target.checked } : entry))} className="accent-azure" /><span className={`min-w-0 flex-1 break-words text-sm ${item.done ? 'text-muted-foreground line-through' : ''}`}>{item.text}</span><Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove ${item.text}`} onClick={() => update('checklist', checklist.filter((_, at) => at !== index))}><X /></Button></li>)}</ul>}
          <div className="flex gap-2"><Input aria-label="Add a checklist item" placeholder="Add a step, then press Enter" className="h-11 text-base" value={checkItem} onChange={event => setCheckItem(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addCheck(); } }} /><Button type="button" variant="outline" onClick={addCheck}><Plus /> Add</Button></div>
        </Field>
        <Field label="Photo" {...help('Photo')}><PhotoField label="Photo" src={draft.photo} onPhoto={setPhoto} /></Field>
        <Field label="Progress (%)" htmlFor={id('progress')} {...help('Progress (%)')}><Input id={id('progress')} type="number" inputMode="numeric" min={0} max={100} className="h-11 text-base" value={draft.progress || ''} placeholder="0" onChange={event => update('progress', Math.max(0, Math.min(100, Number(event.target.value) || 0)))} /></Field>
        {text('dependencies', 'Dependencies', { placeholder: 'Work that must finish first' })}
        {text('responsible', 'Responsible parties', { placeholder: 'Anyone else responsible' })}
        {text('notified', 'Notified parties', { placeholder: 'Who should be kept informed' })}
      </>}
    </>,
    Defect: <>{status('segmented')}{notes('Notes', 'What you saw and what needs to happen')}</>,
    Document: <>
      {text('tags', 'Tags', { placeholder: 'e.g. electrical, level 2' })}
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium" data-guide-field="Share With Client"><span>Share With Client<span className="block text-xs font-normal text-muted-foreground">Only shared documents appear in the client portal.</span></span><Switch aria-label="Share With Client" checked={draft.shareWithClient === true} onCheckedChange={value => update('shareWithClient', value)} /></label>
      {draft.shareWithClient && <Field label="Client document category" {...help('Client document category')}><ChoiceCards label="Client document category" variant="segmented" value={draft.portalCategory || 'Drawings'} options={DOCUMENT_PORTAL_CATEGORIES.map(value => ({ value, label: value }))} onChange={value => update('portalCategory', value)} /></Field>}
      {status('segmented')}
      {person('Assigned party')}
      {notes('Notes', 'What changed in this revision')}
    </>,
    Communication: <>{status('segmented')}{person('Assigned party')}{date('date', 'Date')}</>,
    Variation: <>{person('Assigned party')}{notes('Notes', 'What changed and why')}</>,
    Client: <>{status('segmented')}{person('Assigned party')}{notes('Notes', 'Anything worth remembering about this client')}</>,
    Trade: <>{date('insurance', 'Insurance expiry')}{date('licence', 'Licence expiry')}{text('induction', 'Induction', { placeholder: 'e.g. Completed 12 Oct 2026' })}{status('segmented')}{person('Assigned party')}{notes('Notes', 'Anything worth remembering about this trade')}</>,
    Event: <>
      {['Inspection', 'Trade Booking', 'Delivery'].includes(draft.category) && <div className="space-y-3">
        <label className="flex min-h-11 items-center justify-between gap-3 text-sm" data-guide-field="Outdoor work"><span><span className="block font-medium">Outdoor work</span><span className="block text-xs font-normal text-muted-foreground">Show a weather or site-condition note with this item.</span></span><Switch aria-label="Outdoor work" checked={draft.outdoor === true} onCheckedChange={value => update('outdoor', value)} /></label>
        {draft.outdoor === true && <Field label="Weather / site-condition note" htmlFor={id('weather')} {...help('Weather / site-condition note')}><Input id={id('weather')} aria-label="Weather / site-condition note" placeholder="e.g. Strong winds possible · review the lifting plan." className="h-11 text-base" value={draft.weatherNote ?? ''} onChange={event => update('weatherNote', event.target.value)} /><p className="text-xs text-muted-foreground">Manual planning note, not a live weather forecast.</p></Field>}
      </div>}
      {status('segmented')}
      {notes('Notes', 'Anything people should know before they arrive')}
    </>,
  };

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft) return;
    if (Object.keys(issues).length) {
      setTried(true);
      // Take the person to the first thing that needs fixing instead of failing quietly.
      requestAnimationFrame(() => { const first = formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.closest<HTMLElement>('[data-guide-field]'); first?.scrollIntoView({ block: 'center' }); (first?.querySelector<HTMLElement>('input, textarea') ?? first?.querySelector<HTMLElement>('[role="radio"]'))?.focus({ preventScroll: true }); });
      return;
    }
    if (!allowed) { toast.error("Access restricted in this role preview"); return; }
    const record = prepareRecordForSave(draft);
    save(record);
    if (inDatabase) return; // The database reply reports success, with its own View action.
    if (isNew) {
      announceCreated(record.kind, record.title);
      toast.success(`${record.kind} created`, { description: `${record.title} · saved in demonstration`, action: { label: 'View', onClick: () => viewRecord(record.kind, record.title) }, cancel: { label: 'Undo', onClick: () => remove(record.id) } });
    } else toast.success(`${record.kind} saved in demonstration`);
  }
  const blocked = loadingLive ? 'Loading your projects…' : !allowed ? `Your ${role} role can’t ${isNew ? 'create' : 'change'} ${module.toLowerCase()}.` : null;
  const title = kind === 'Communication' ? (isNew ? 'Add Communication' : 'Edit Communication') : `${isNew ? 'New' : 'Edit'} ${kind.toLowerCase()}`;
  const action = kind === 'Communication' ? 'Save Communication' : isNew ? `Create ${kind.toLowerCase()}` : 'Save changes';
  const pickedFile = draft.attachment ? { name: draft.attachment, ...(draft.fileSize ? { detail: draft.fileSize } : {}) } : null;

  return (
    <FormSheet open={Boolean(editing)} onClose={() => edit(null)} title={title} helper={HELPER[kind]} formRef={formRef} onSubmit={submit} preview={<RecordPreview record={draft} showMoney={showMoney} />}
      footer={<FormActions onCancel={() => edit(null)} label={action} busy={inDatabase && liveData.saving} blocked={blocked}
        extra={kind === 'Communication' && communicationApp && !['record', 'setup'].includes(communicationApp.mode) ? <Button type="button" variant="outline" disabled={!draftLink} onClick={() => { if (!draftLink) return; window.open(draftLink, '_blank', 'noopener,noreferrer'); }}>Open {communicationApp.name}</Button> : undefined} />}>
      {saveError && saveDetail && (upgradeRequired || companyPeopleLimit) && <div role="alert" className={upgradeRequired ? 'space-y-2 rounded-md border border-azure/30 bg-azure/5 p-3 text-sm' : 'rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'}>
        {upgradeRequired ? <>
          {saveDetail.label && <p className="font-semibold text-foreground">{saveDetail.label}</p>}
          {saveDetail.description && <p className="text-secondary-foreground">{saveDetail.description}</p>}
          {saveDetail.message && <p className="text-muted-foreground">{saveDetail.message}</p>}
          <Button type="button" variant="outline" size="sm" disabled>Subscribe (coming soon)</Button>
        </> : <p>{saveDetail.message ?? saveError.message}</p>}
      </div>}
      {kind === 'Defect' && <Field label="Photo" {...help('Photo')}><PhotoField label="Photo" src={draft.photo} onPhoto={setPhoto} {...(!isNew ? { fallback: <DefectPhoto title={draft.title} className="h-40 rounded-xl" /> } : {})} /></Field>}
      {kind === 'Document' && <Field label="File" {...help('File')}><FileDrop file={pickedFile} onFile={file => { if (!file) return; setDraft(current => current ? { ...current, attachment: file.name, fileSize: formatBytes(file.size), title: current.title.trim() ? current.title : titleFromFileName(file.name), ...(isNew ? { category: guessDocumentCategory(file.name, file.type) } : {}) } : current); setOtherDocument(false); }} /><p className="text-xs text-muted-foreground">Sample mode keeps the file name only; nothing is uploaded.</p></Field>}
      {kind === 'Communication' && <CommunicationApps value={draft.category} onSelect={app => update('category', app.name)} />}
      <Section title="The essentials">
        {text('title', TITLE_LABEL[kind], { required: true, placeholder: TITLE_PLACEHOLDER[kind], error: shown('title') })}
        {inDatabase && <p role="note" className="rounded-md border border-azure/30 bg-azure/5 px-3 py-2 text-xs text-muted-foreground">Saved to your Foresite database. Only the fields your database stores are shown here.</p>}
        {projectField}
        {essentials[kind]}
      </Section>
      <MoreDetails open={more} onOpenChange={setMore}>{details[kind]}</MoreDetails>
      <RecordWalkthrough key={`${kind}:${draft.id}`} formRef={formRef} kind={kind} scanKey={`${kind}:${draft.category}:${draft.shareWithClient}:${draft.outdoor}:${more}`} />
    </FormSheet>
  );
}
