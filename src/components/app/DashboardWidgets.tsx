import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, ChevronDown, Eye, FolderInput, LayoutTemplate, Minus, MoreHorizontal, LayoutDashboard, Plus, RotateCcw, Trash2, X } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { DASHBOARD_PRESETS, packRows, presetLayout, type Placement } from '@/lib/dashboard-presets';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { authService } from '@/lib/services/authService';
import { GROUP_ACCENTS, moveWidget, normaliseLayout, preferenceKey, type DashboardGroup, type DashboardLayout, type GroupAccent, type WidgetId, type WidgetOptions, type WidgetSize, type WidgetColour } from '@/lib/workspace-preferences';
import { cn } from '@/lib/utils';
import { FitToWidget } from './FitToWidget';

export type DashboardWidget = { id: WidgetId; title: string; size?: 'small' | 'wide'; group?: string; content: ReactNode | ((size: WidgetSize) => ReactNode) };
/** Relationship group: the apex group stays open; others fold, showing a one-line summary when closed. */
export type DashboardSection = { id: string; title: string; tier: 'apex' | 'pillar' | 'support'; accent: GroupAccent; score?: number | undefined; summary: string };
const ACCENT: Record<GroupAccent, { bar: string; text: string; tint: string; label: string }> = {
  navy: { bar: 'bg-primary', text: 'text-primary', tint: 'bg-primary/[0.04] ring-primary/10', label: 'Deep navy' },
  azure: { bar: 'bg-azure', text: 'text-azure', tint: 'bg-azure/[0.04] ring-azure/15', label: 'Azure blue' },
  good: { bar: 'bg-chart-5', text: 'text-chart-5', tint: 'bg-chart-5/[0.04] ring-chart-5/15', label: 'Green' },
  orange: { bar: 'bg-construction', text: 'text-construction', tint: 'bg-construction/[0.04] ring-construction/15', label: 'Construction orange' },
  slate: { bar: 'bg-muted-foreground', text: 'text-muted-foreground', tint: 'bg-muted/30 ring-border', label: 'Slate' },
};
const COLOURS: {id:WidgetColour; label:string; swatch:string}[] = [{id:'default',label:'White / default',swatch:'bg-card'}, {id:'navy',label:'Deep navy',swatch:'bg-primary'}, {id:'slate',label:'Slate',swatch:'bg-secondary-foreground'}, {id:'azure',label:'Azure blue',swatch:'bg-azure'}, {id:'orange',label:'Construction orange',swatch:'bg-construction'}];
function SortableWidget({ widget, editing, options, onOptions, onHide, wide, narrow, groups, groupId, onMove, ready = true, order = 0 }: { ready?: boolean; order?: number; widget: DashboardWidget; editing: boolean; options: WidgetOptions; onOptions: (options: WidgetOptions) => void; onHide: () => void; wide: Placement | undefined; narrow: Placement | undefined; groups: DashboardGroup[]; groupId: string; onMove: (group: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id, disabled: !editing });
  const size = options.size ?? (widget.size === 'wide' ? 'large' : widget.size === 'small' ? 'small' : 'medium');
  // Spans come from packRows so each row fills edge to edge and ends level (2 columns narrow, 4 wide).
  // A small tile stretched to a taller row shows its medium view instead of empty space.
  const shown: WidgetSize = size === 'small' && (wide?.rows ?? 1) > 1 ? 'medium' : size;
  const spans = { '--c2': narrow?.cols ?? 2, '--r2': narrow?.rows ?? 2, '--c4': wide?.cols ?? 2, '--r4': wide?.rows ?? 2 } as CSSProperties;
  if (!ready) return <div style={spans} data-testid="widget-skeleton" aria-hidden="true" className="dash-tile relative min-w-0 rounded-2xl border border-border/60 bg-card/60 p-4"><Skeleton className="h-3 w-1/3" /><Skeleton className="mt-3 h-6 w-1/2" /><Skeleton className="mt-3 h-3 w-3/4" /></div>;
  return <div ref={setNodeRef} style={{ ...spans, animationDelay: `${Math.min(order, 12) * 55}ms`, transform: CSS.Translate.toString(transform), transition }} data-widget={widget.id} data-size={size} data-colour={options.colour ?? 'default'} className={cn('dash-tile tile-reveal relative min-w-0', isDragging && 'z-30')}>
    <div className={cn('relative h-full rounded-xl widget-preset', `widget-colour-${options.colour ?? 'default'}`, editing && 'outline outline-1 outline-azure/40', isDragging && 'shadow-raised ring-2 ring-azure')}>
      <div inert={editing || undefined} className={cn('h-full rounded-xl', editing && !isDragging && 'dashboard-widget-edit')}><FitToWidget className="widget-content h-full rounded-xl">{typeof widget.content === 'function' ? widget.content(shown) : widget.content}</FitToWidget></div>
      {editing && <>
        <Button variant="ghost" className={cn('absolute inset-0 z-10 h-full w-full rounded-xl p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-azure select-none', isDragging ? 'cursor-grabbing' : 'cursor-grab')} aria-label={`Drag ${widget.title}`} title={`Move ${widget.title}`} {...attributes} {...listeners} />
        <Button variant="secondary" size="icon-xs" className="absolute -left-2 -top-2 z-20 rounded-full border border-border shadow-panel" aria-label={`Hide ${widget.title}`} title="Hide widget" onClick={onHide}><Minus /></Button>
        <DropdownMenu><DropdownMenuTrigger asChild><Button variant="secondary" size="icon-xs" className="absolute -right-2 -top-2 z-20 rounded-full border border-border shadow-panel" aria-label={`Options for ${widget.title}`} title="Widget options"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Widget size</DropdownMenuLabel><DropdownMenuRadioGroup value={size} onValueChange={value => onOptions({...options,size:value as WidgetSize})}>{(['small','medium','large'] as const).map(value => <DropdownMenuRadioItem key={value} value={value}>{value.charAt(0).toUpperCase()+value.slice(1)}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator /><DropdownMenuLabel>Background colour</DropdownMenuLabel><DropdownMenuRadioGroup value={options.colour ?? 'default'} onValueChange={value => onOptions({...options,colour:value as WidgetColour})}>{COLOURS.map(colour => <DropdownMenuRadioItem key={colour.id} value={colour.id}><span className={cn('h-3 w-3 rounded-full border border-border',colour.swatch)} />{colour.label}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator /><DropdownMenuLabel className="flex items-center gap-1.5"><FolderInput className="size-3.5" /> Move to group</DropdownMenuLabel><DropdownMenuRadioGroup value={groupId} onValueChange={onMove}>{groups.map(group => <DropdownMenuRadioItem key={group.id} value={group.id}><span className={cn('h-3 w-1 rounded-full', ACCENT[group.accent].bar)} />{group.title || 'Untitled group'}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator /><DropdownMenuItem onSelect={() => onOptions({})}><RotateCcw /> Reset this widget</DropdownMenuItem><DropdownMenuItem onSelect={onHide}><Eye /> Hide widget</DropdownMenuItem>
        </DropdownMenuContent></DropdownMenu>
      </>}
    </div>
  </div>;
}

function PresetPreview({ id }: { id: string }) {
  const layout = presetLayout(id);
  return <div className="space-y-1" aria-hidden="true">{(layout.groups ?? []).map(group => {
    const items = layout.order.filter(w => layout.assign?.[w] === group.id).map(w => ({ id: w, size: layout.options[w]?.size ?? 'medium' as WidgetSize }));
    return <div key={group.id} className={cn('rounded-md p-1 ring-1', ACCENT[group.accent].tint)}>
      <div className={cn('mb-0.5 h-1 w-6 rounded-full', ACCENT[group.accent].bar)} />
      <div className="grid grid-cols-4 gap-0.5" style={{ gridAutoRows: '5px' }}>{packRows(items, 4).map(p => <span key={p.id} className="rounded-[2px] bg-card ring-1 ring-border" style={{ gridColumn: `span ${p.cols}`, gridRow: `span ${p.rows}` }} />)}</div>
    </div>;
  })}</div>;
}

export function DashboardWidgets({ widgets, sections = [] }: { widgets: DashboardWidget[]; sections?: DashboardSection[] }) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [sectionKey, setSectionKey] = useState<string | null>(null);
  const [layout, setLayout] = useState<DashboardLayout>(() => presetLayout('overview'));
  const [saved, setSaved] = useState<DashboardLayout>(() => presetLayout('overview'));
  const [editing, setEditing] = useState(false);
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => {
    const user = authService.getCurrentUser();
    setReady(true);
    if (!user) return;
    const key = preferenceKey(user.id, 'dashboard'); setStorageKey(key);
    const folds = preferenceKey(user.id, 'dashboard-sections'); setSectionKey(folds);
    try { const value: unknown = JSON.parse(localStorage.getItem(folds) || '[]'); if (Array.isArray(value)) setCollapsed(value.filter((id): id is string => typeof id === 'string')); } catch { /* default open */ }
    try { const stored = localStorage.getItem(key); if (stored) { const restored = normaliseLayout(JSON.parse(stored)); setLayout(restored); setSaved(restored); } } catch { setStatus('Your default layout is ready.'); }
  }, []);
  const groups: DashboardGroup[] = layout.groups ?? presetLayout('overview').groups ?? [];
  const groupOf = (id: WidgetId) => { const g = layout.assign?.[id] ?? widgets.find(w => w.id === id)?.group; return g && groups.some(x => x.id === g) ? g : groups[0]?.id ?? ''; };
  const visible = layout.order.flatMap(id => { const widget = widgets.find(widget => widget.id === id); return widget && !layout.hidden.includes(id) ? [widget] : []; });
  const sizeOf = (w: DashboardWidget): WidgetSize => layout.options?.[w.id]?.size ?? (w.size === 'wide' ? 'large' : w.size === 'small' ? 'small' : 'medium');
  // Editing grouping materialises the groups so later changes persist with the layout.
  const editGroups = (change: (groups: DashboardGroup[], assign: Partial<Record<WidgetId, string>>) => { groups: DashboardGroup[]; assign: Partial<Record<WidgetId, string>> }) => setLayout(current => {
    const base = current.groups ?? groups; const assign = { ...Object.fromEntries(widgets.map(w => [w.id, groupOf(w.id)])), ...current.assign } as Partial<Record<WidgetId, string>>;
    return { ...current, ...change(base, assign) };
  });
  const moveTo = (id: WidgetId, group: string) => editGroups((g, assign) => ({ groups: g, assign: { ...assign, [id]: group } }));
  function toggleSection(id: string) {
    setCollapsed(current => { const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id]; try { if (sectionKey) localStorage.setItem(sectionKey, JSON.stringify(next)); } catch { /* session only */ } return next; });
  }
  const grid = (items: DashboardWidget[]) => {
    const sized = items.map(w => ({ id: w.id, size: sizeOf(w) }));
    const wide = packRows(sized, 4), narrow = packRows(sized, 2);
    return <SortableContext items={items.map(widget => widget.id)} strategy={() => null}>
      <div className="dash-grid grid auto-rows-[6.5rem] md:auto-rows-[8rem] grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">{items.map((widget, index) => <SortableWidget key={widget.id} ready={ready} order={index} widget={widget} editing={editing} wide={wide.find(p => p.id === widget.id)} narrow={narrow.find(p => p.id === widget.id)} groups={groups} groupId={groupOf(widget.id)} onMove={group => moveTo(widget.id, group)} options={layout.options?.[widget.id] ?? {}} onOptions={options => setLayout(current => ({...current,options:{...current.options,[widget.id]:options}}))} onHide={() => setLayout(current => ({ ...current, hidden: [...current.hidden, widget.id] }))} />)}</div>
    </SortableContext>;
  };
  function save() {
    try {
      if (!storageKey) throw new Error('No account');
      const upgraded = normaliseLayout(layout);
      localStorage.setItem(storageKey, JSON.stringify(upgraded)); setLayout(upgraded); setSaved(upgraded); setEditing(false); setStatus('Layout saved for this account in this browser.');
    } catch { setStatus('Could not save your layout. Browser storage may be unavailable; try again.'); }
  }
  return <div className="space-y-4">
    <div className="-mt-2 flex flex-wrap items-center justify-end gap-2">
      {editing && <p className="mr-auto text-xs text-muted-foreground">{visible.length} visible widgets · browser-only preferences</p>}
      {editing ? <>
        <Popover open={presetsOpen} onOpenChange={setPresetsOpen}><PopoverTrigger asChild><Button variant="outline" size="sm"><LayoutTemplate /> Presets</Button></PopoverTrigger>
          <PopoverContent align="end" className="w-[min(92vw,34rem)] p-3"><p className="mb-2 text-sm font-semibold">Dashboard presets</p><p className="mb-3 text-xs text-muted-foreground">Pick a starting layout, then adjust it. Nothing changes until you save.</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">{DASHBOARD_PRESETS.map(preset => <button key={preset.id} type="button" className="rounded-xl border border-border bg-card p-2.5 text-left transition hover:border-azure focus-visible:ring-2 focus-visible:ring-azure" onClick={() => { setLayout(presetLayout(preset.id)); setPresetsOpen(false); setStatus(`${preset.name} preset applied — save to keep it.`); }}>
              <PresetPreview id={preset.id} /><p className="mt-2 text-sm font-medium">{preset.name}</p><p className="text-xs text-muted-foreground">{preset.description}</p></button>)}</div>
          </PopoverContent></Popover>
        <Button variant="ghost" size="icon-sm" aria-label="Reset dashboard layout" title="Reset to default" onClick={() => setLayout(presetLayout('overview'))}><RotateCcw /></Button><Button variant="outline" size="sm" onClick={() => { setLayout(saved); setEditing(false); setStatus(''); }}><X /> Cancel</Button><Button size="sm" onClick={save}><Check /> Save layout</Button></> : <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground" disabled={!storageKey} onClick={() => { setEditing(true); setStatus(''); }}><LayoutDashboard className="size-3.5" /> Edit dashboard</Button>}
    </div>
    {editing && layout.hidden.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Hidden widgets">{layout.hidden.map(id => <Button key={id} variant="outline" size="sm" onClick={() => setLayout(current => ({ ...current, hidden: current.hidden.filter(item => item !== id) }))}><Eye />{widgets.find(widget => widget.id === id)?.title}</Button>)}</div>}
    <p role="status" className={cn('text-xs text-muted-foreground', !status && 'sr-only')}>{status}</p>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
      if (!over || active.id === over.id) return;
      const from = groupOf(active.id as WidgetId), to = groupOf(over.id as WidgetId);
      if (from !== to) moveTo(active.id as WidgetId, to);
      setLayout(current => moveWidget(current, active.id as WidgetId, over.id as WidgetId));
    }}>
      {/* Only the active tile translates; dropping on a tile in another group moves it there. */}
      <div className="space-y-6">
        {groups.map((group, index) => {
          const items = visible.filter(widget => groupOf(widget.id) === group.id);
          if (!items.length && !editing) return null;
          const tone = ACCENT[group.accent];
          const info = sections.find(section => section.id === group.id && section.title === group.title);
          const summary = info?.summary ?? items.map(item => item.title).join(', ');
          const open = group.tier === 'apex' || editing || !collapsed.includes(group.id);
          const panelId = `dashboard-section-${group.id}`;
          return <section key={group.id} aria-label={group.title || 'Untitled group'} data-tier={group.tier} className={cn('rounded-2xl p-2 ring-1 md:p-3', tone.tint, `group-glow-${group.accent}`)}>
            <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-1">
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className={cn('shrink-0 rounded-full', tone.bar, group.tier === 'apex' ? 'h-6 w-1.5' : group.tier === 'pillar' ? 'h-5 w-1' : 'h-4 w-1 opacity-60')} />
                <div className="min-w-0 flex-1">
                  {editing ? <Input aria-label="Group name" value={group.title} maxLength={60} className="h-8 max-w-xs text-sm font-semibold" onChange={event => { const title = event.target.value; editGroups((g, assign) => ({ groups: g.map(x => x.id === group.id ? { ...x, title } : x), assign })); }} />
                  : <h2 className={cn('truncate font-semibold tracking-tight', group.tier === 'apex' ? 'text-base text-foreground' : group.tier === 'pillar' ? 'text-sm text-foreground' : 'text-xs uppercase tracking-wider text-muted-foreground')}>{group.title}</h2>}
                  {!open && <p className="truncate text-xs text-muted-foreground">{summary}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {info?.score !== undefined && !editing && <span className={cn('rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-border', tone.text)} title="Contribution to business health">{info.score}%</span>}
                {editing && <>
                  <DropdownMenu><DropdownMenuTrigger asChild><Button variant="outline" size="sm" aria-label={`Colour for ${group.title || 'group'}`}><span className={cn('h-3 w-3 rounded-full', tone.bar)} /> Colour</Button></DropdownMenuTrigger><DropdownMenuContent align="end">
                    <DropdownMenuRadioGroup value={group.accent} onValueChange={value => editGroups((g, assign) => ({ groups: g.map(x => x.id === group.id ? { ...x, accent: value as GroupAccent } : x), assign }))}>{GROUP_ACCENTS.map(accent => <DropdownMenuRadioItem key={accent} value={accent}><span className={cn('h-3 w-3 rounded-full', ACCENT[accent].bar)} />{ACCENT[accent].label}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
                    <DropdownMenuSeparator /><DropdownMenuLabel>Importance</DropdownMenuLabel>
                    <DropdownMenuRadioGroup value={group.tier} onValueChange={value => editGroups((g, assign) => ({ groups: g.map(x => x.id === group.id ? { ...x, tier: value as DashboardGroup['tier'] } : x), assign }))}><DropdownMenuRadioItem value="apex">Main (always open)</DropdownMenuRadioItem><DropdownMenuRadioItem value="pillar">Secondary</DropdownMenuRadioItem><DropdownMenuRadioItem value="support">Supporting</DropdownMenuRadioItem></DropdownMenuRadioGroup>
                  </DropdownMenuContent></DropdownMenu>
                  {groups.length > 1 && <Button variant="ghost" size="icon-sm" aria-label={`Remove ${group.title || 'group'}`} title="Remove group (its widgets move to the first group)" onClick={() => editGroups((g, assign) => { const rest = g.filter(x => x.id !== group.id); const target = rest[0]!.id; return { groups: rest, assign: Object.fromEntries(Object.entries(assign).map(([k, v]) => [k, v === group.id ? target : v])) as Partial<Record<WidgetId, string>> }; })}><Trash2 /></Button>}
                </>}
                {group.tier !== 'apex' && !editing && <Button variant="ghost" size="icon-sm" aria-expanded={open} aria-controls={panelId} aria-label={`${open ? 'Fold' : 'Expand'} ${group.title}`} onClick={() => toggleSection(group.id)}><ChevronDown className={cn('transition-transform', !open && '-rotate-90')} /></Button>}
              </div>
            </div>
            {open && <div id={panelId}>{items.length ? grid(items) : <p className="rounded-xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">Empty group — use a widget's options menu → Move to group{index === 0 ? '' : ', or drop a widget here from another group'}.</p>}</div>}
          </section>;
        })}
        {editing && <Button variant="outline" size="sm" className="w-full border-dashed" onClick={() => editGroups((g, assign) => ({ groups: [...g, { id: `group-${Date.now().toString(36)}`, title: 'New group', accent: 'slate', tier: 'pillar' }], assign }))}><Plus /> Add group</Button>}
      </div>
    </DndContext>
    {!visible.length && <p className="py-10 text-center text-sm text-muted-foreground">No widgets selected.</p>}
  </div>;
}
