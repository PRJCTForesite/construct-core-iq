import { useEffect, useState, type ReactNode } from 'react';
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, ChevronDown, Eye, Minus, MoreHorizontal, LayoutDashboard, RotateCcw, X } from 'lucide-react';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { authService } from '@/lib/services/authService';
import { defaultLayout, moveWidget, normaliseLayout, preferenceKey, type DashboardLayout, type WidgetId, type WidgetOptions, type WidgetSize, type WidgetColour } from '@/lib/workspace-preferences';
import { cn } from '@/lib/utils';
import { FitToWidget } from './FitToWidget';

export type DashboardWidget = { id: WidgetId; title: string; size?: 'small' | 'wide'; group?: string; content: ReactNode | ((size: WidgetSize) => ReactNode) };
/** Relationship group: the apex group stays open; others fold, showing a one-line summary when closed. */
export type DashboardSection = { id: string; title: string; tier: 'apex' | 'pillar' | 'support'; accent: 'navy' | 'azure' | 'good' | 'orange' | 'slate'; score?: number | undefined; summary: string };
const ACCENT: Record<DashboardSection['accent'], { bar: string; text: string; tint: string }> = {
  navy: { bar: 'bg-primary', text: 'text-primary', tint: 'bg-primary/[0.04] ring-primary/10' },
  azure: { bar: 'bg-azure', text: 'text-azure', tint: 'bg-azure/[0.04] ring-azure/15' },
  good: { bar: 'bg-chart-5', text: 'text-chart-5', tint: 'bg-chart-5/[0.04] ring-chart-5/15' },
  orange: { bar: 'bg-construction', text: 'text-construction', tint: 'bg-construction/[0.04] ring-construction/15' },
  slate: { bar: 'bg-muted-foreground', text: 'text-muted-foreground', tint: 'bg-muted/30 ring-border' },
};
const COLOURS: {id:WidgetColour; label:string; swatch:string}[] = [{id:'default',label:'White / default',swatch:'bg-card'}, {id:'navy',label:'Deep navy',swatch:'bg-primary'}, {id:'slate',label:'Slate',swatch:'bg-secondary-foreground'}, {id:'azure',label:'Azure blue',swatch:'bg-azure'}, {id:'orange',label:'Construction orange',swatch:'bg-construction'}];
function SortableWidget({ widget, editing, options, onOptions, onHide }: { widget: DashboardWidget; editing: boolean; options: WidgetOptions; onOptions: (options: WidgetOptions) => void; onHide: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: widget.id, disabled: !editing });
  const size = options.size ?? (widget.size === 'wide' ? 'large' : widget.size === 'small' ? 'small' : 'medium');
  // Fixed unit heights: small = 1 row, medium = 2, large = 3, so every row ends on the same line.
  const rows = size === 'small' ? 1 : size === 'medium' ? 2 : 3;
  return <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition, gridRowEnd: `span ${rows}` }} data-widget={widget.id} data-size={size} data-colour={options.colour ?? 'default'} className={cn('relative min-w-0', size === 'large' ? 'col-span-2 xl:col-span-4' : size === 'small' ? '' : 'col-span-2', isDragging && 'z-30')}>
    <div className={cn('relative h-full rounded-xl widget-preset', `widget-colour-${options.colour ?? 'default'}`, editing && 'outline outline-1 outline-azure/40', isDragging && 'shadow-raised ring-2 ring-azure')}>
      <div inert={editing || undefined} className={cn('h-full rounded-xl', editing && !isDragging && 'dashboard-widget-edit')}><FitToWidget className="widget-content h-full rounded-xl">{typeof widget.content === 'function' ? widget.content(size) : widget.content}</FitToWidget></div>
      {editing && <>
        <Button variant="ghost" className={cn('absolute inset-0 z-10 h-full w-full rounded-xl p-0 hover:bg-transparent focus-visible:ring-2 focus-visible:ring-azure select-none', isDragging ? 'cursor-grabbing' : 'cursor-grab')} aria-label={`Drag ${widget.title}`} title={`Move ${widget.title}`} {...attributes} {...listeners} />
        <Button variant="secondary" size="icon-xs" className="absolute -left-2 -top-2 z-20 rounded-full border border-border shadow-panel" aria-label={`Hide ${widget.title}`} title="Hide widget" onClick={onHide}><Minus /></Button>
        <DropdownMenu><DropdownMenuTrigger asChild><Button variant="secondary" size="icon-xs" className="absolute -right-2 -top-2 z-20 rounded-full border border-border shadow-panel" aria-label={`Options for ${widget.title}`} title="Widget options"><MoreHorizontal /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Widget size</DropdownMenuLabel><DropdownMenuRadioGroup value={size} onValueChange={value => onOptions({...options,size:value as WidgetSize})}>{(['small','medium','large'] as const).map(value => <DropdownMenuRadioItem key={value} value={value}>{value.charAt(0).toUpperCase()+value.slice(1)}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator /><DropdownMenuLabel>Background colour</DropdownMenuLabel><DropdownMenuRadioGroup value={options.colour ?? 'default'} onValueChange={value => onOptions({...options,colour:value as WidgetColour})}>{COLOURS.map(colour => <DropdownMenuRadioItem key={colour.id} value={colour.id}><span className={cn('h-3 w-3 rounded-full border border-border',colour.swatch)} />{colour.label}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
          <DropdownMenuSeparator /><DropdownMenuItem onSelect={() => onOptions({})}><RotateCcw /> Reset this widget</DropdownMenuItem><DropdownMenuItem onSelect={onHide}><Eye /> Hide widget</DropdownMenuItem>
        </DropdownMenuContent></DropdownMenu>
      </>}
    </div>
  </div>;
}
export function DashboardWidgets({ widgets, sections = [] }: { widgets: DashboardWidget[]; sections?: DashboardSection[] }) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [sectionKey, setSectionKey] = useState<string | null>(null);
  const [layout, setLayout] = useState<DashboardLayout>(defaultLayout);
  const [saved, setSaved] = useState<DashboardLayout>(defaultLayout);
  const [editing, setEditing] = useState(false);
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  useEffect(() => {
    const user = authService.getCurrentUser();
    if (!user) return;
    const key = preferenceKey(user.id, 'dashboard'); setStorageKey(key);
    const folds = preferenceKey(user.id, 'dashboard-sections'); setSectionKey(folds);
    try { const value: unknown = JSON.parse(localStorage.getItem(folds) || '[]'); if (Array.isArray(value)) setCollapsed(value.filter((id): id is string => typeof id === 'string')); } catch { /* default open */ }
    try { const restored = normaliseLayout(JSON.parse(localStorage.getItem(key) || 'null')); setLayout(restored); setSaved(restored); } catch { setStatus('Your default layout is ready.'); }
  }, []);
  const visible = layout.order.flatMap(id => { const widget = widgets.find(widget => widget.id === id); return widget && !layout.hidden.includes(id) ? [widget] : []; });
  function toggleSection(id: string) {
    setCollapsed(current => { const next = current.includes(id) ? current.filter(item => item !== id) : [...current, id]; try { if (sectionKey) localStorage.setItem(sectionKey, JSON.stringify(next)); } catch { /* session only */ } return next; });
  }
  const grid = (items: DashboardWidget[]) => <SortableContext items={items.map(widget => widget.id)} strategy={() => null}>
    <div className="grid grid-flow-row-dense auto-rows-[6.5rem] md:auto-rows-[8rem] grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">{items.map(widget => <SortableWidget key={widget.id} widget={widget} editing={editing} options={layout.options?.[widget.id] ?? {}} onOptions={options => setLayout(current => ({...current,options:{...current.options,[widget.id]:options}}))} onHide={() => setLayout(current => ({ ...current, hidden: [...current.hidden, widget.id] }))} />)}</div>
  </SortableContext>;
  const grouped = sections.map(section => ({ section, items: visible.filter(widget => widget.group === section.id) }));
  const loose = visible.filter(widget => !sections.some(section => section.id === widget.group));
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
      {editing ? <><Button variant="ghost" size="icon-sm" aria-label="Reset dashboard layout" title="Reset to default" onClick={() => setLayout(defaultLayout())}><RotateCcw /></Button><Button variant="outline" size="sm" onClick={() => { setLayout(saved); setEditing(false); setStatus(''); }}><X /> Cancel</Button><Button size="sm" onClick={save}><Check /> Save layout</Button></> : <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-muted-foreground" disabled={!storageKey} onClick={() => { setEditing(true); setStatus(''); }}><LayoutDashboard className="size-3.5" /> Edit dashboard</Button>}
    </div>
    {editing && layout.hidden.length > 0 && <div className="flex flex-wrap gap-2" aria-label="Hidden widgets">{layout.hidden.map(id => <Button key={id} variant="outline" size="sm" onClick={() => setLayout(current => ({ ...current, hidden: current.hidden.filter(item => item !== id) }))}><Eye />{widgets.find(widget => widget.id === id)?.title}</Button>)}</div>}
    <p role="status" className={cn('text-xs text-muted-foreground', !status && 'sr-only')}>{status}</p>
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => { const group = (id: unknown) => widgets.find(widget => widget.id === id)?.group; if (over && active.id !== over.id && group(active.id) === group(over.id)) setLayout(current => moveWidget(current, active.id as WidgetId, over.id as WidgetId)); }}>
      {/* Mixed-size tiles stay in their slots until drop; only the active tile translates. Moves stay within a group. */}
      <div className="space-y-5">
        {grouped.map(({ section, items }) => {
          if (!items.length) return null;
          const tone = ACCENT[section.accent];
          const open = section.tier === 'apex' || editing || !collapsed.includes(section.id);
          const panelId = `dashboard-section-${section.id}`;
          return <section key={section.id} aria-labelledby={`${panelId}-title`} data-tier={section.tier} className={cn('rounded-2xl', section.tier === 'apex' ? cn('p-2 ring-1 md:p-3', tone.tint) : section.tier === 'support' && 'opacity-95')}>
            <div className={cn('mb-2 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-1', section.tier === 'apex' && 'mb-3')}>
              <div className="flex min-w-0 items-center gap-2.5">
                <span aria-hidden="true" className={cn('shrink-0 rounded-full', tone.bar, section.tier === 'apex' ? 'h-6 w-1.5' : section.tier === 'pillar' ? 'h-5 w-1' : 'h-4 w-1 opacity-60')} />
                <div className="min-w-0">
                  <h2 id={`${panelId}-title`} className={cn('truncate font-semibold tracking-tight', section.tier === 'apex' ? 'text-base text-foreground' : section.tier === 'pillar' ? 'text-sm text-foreground' : 'text-xs uppercase tracking-wider text-muted-foreground')}>{section.title}</h2>
                  {!open && <p className="truncate text-xs text-muted-foreground">{section.summary}</p>}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {section.score !== undefined && <span className={cn('rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums ring-1 ring-border', tone.text)} title="Contribution to business health">{section.score}%</span>}
                {section.tier !== 'apex' && !editing && <Button variant="ghost" size="icon-sm" aria-expanded={open} aria-controls={panelId} aria-label={`${open ? 'Fold' : 'Expand'} ${section.title}`} onClick={() => toggleSection(section.id)}><ChevronDown className={cn('transition-transform', !open && '-rotate-90')} /></Button>}
              </div>
            </div>
            {open && <div id={panelId}>{grid(items)}</div>}
          </section>;
        })}
        {loose.length > 0 && grid(loose)}
      </div>
    </DndContext>
    {!visible.length && <p className="py-10 text-center text-sm text-muted-foreground">No widgets selected.</p>}
  </div>;
}