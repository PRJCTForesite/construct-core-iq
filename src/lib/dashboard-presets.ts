import type { DashboardGroup, DashboardLayout, WidgetId, WidgetOptions, WidgetSize } from './workspace-preferences';
import { WIDGET_IDS } from './workspace-preferences';

export type Placement = { id: WidgetId; cols: number; rows: number };
const HEIGHT: Record<WidgetSize, number> = { small: 1, medium: 2, large: 3 };

/** Packs widgets into rows of `columns`; every tile in a row takes the row's height and the last one fills leftover columns, so rows end level with no dead space. */
export function packRows(items: { id: WidgetId; size: WidgetSize }[], columns: number, halfUnits = false): Placement[] {
  const out: Placement[] = [];
  let row: Placement[] = [], used = 0;
  const flush = () => {
    if (!row.length) return;
    const height = Math.max(...row.map(item => item.rows));
    row.forEach(item => { item.rows = height; });
    row[row.length - 1]!.cols += columns - used;
    out.push(...row); row = []; used = 0;
  };
  for (const item of items) {
    const compact = halfUnits && item.size==='small' && ['upcoming','defects-count'].includes(item.id);
    if (halfUnits && row.length && (row[0]!.rows === 1) !== compact) flush();
    const cols = Math.min(columns, item.size === 'small' ? 1 : item.size === 'medium' ? 2 : columns);
    if (used + cols > columns) flush();
    row.push({ id: item.id, cols, rows: halfUnits ? (item.size==='small'&&['upcoming','defects-count'].includes(item.id)?1:HEIGHT[item.size]*2) : HEIGHT[item.size] }); used += cols;
  }
  flush();
  return out;
}

type PresetGroup = DashboardGroup & { widgets: [WidgetId, WidgetSize][] };
export type DashboardPreset = { id: string; name: string; description: string; groups: PresetGroup[] };

export const DASHBOARD_PRESETS: DashboardPreset[] = [
  { id: 'overview', name: 'Business overview', description: 'Health score first, then the pillars that feed it.', groups: [
    { id: 'command', title: 'Business health', accent: 'navy', tier: 'apex', widgets: [['health', 'medium'], ['alerts', 'medium']] },
    { id: 'financial', title: 'Financials', accent: 'good', tier: 'pillar', widgets: [['invoices', 'medium'], ['cashflow-count', 'small'], ['cashflow', 'medium']] },
    { id: 'schedule', title: 'Schedule & communication', accent: 'azure', tier: 'pillar', widgets: [['projects-count', 'small'], ['priorities', 'medium'], ['upcoming', 'small'], ['projects', 'large']] },
    { id: 'quality', title: 'Quality & defects', accent: 'orange', tier: 'pillar', widgets: [['defects-count', 'medium'], ['project-health', 'medium']] },
    { id: 'tools', title: 'Insights & actions', accent: 'slate', tier: 'support', widgets: [['insights', 'medium'], ['quick-actions', 'medium']] },
  ] },
  { id: 'financial', name: 'Financial focus', description: 'Cash position and money at risk up front.', groups: [
    { id: 'cash', title: 'Cash position', accent: 'good', tier: 'apex', widgets: [['cashflow-count', 'small'], ['invoices', 'medium'], ['cashflow', 'medium']] },
    { id: 'risk', title: 'Money at risk', accent: 'orange', tier: 'pillar', widgets: [['alerts', 'medium'], ['priorities', 'medium'], ['projects', 'large']] },
    { id: 'health', title: 'Business health', accent: 'navy', tier: 'support', widgets: [['health', 'medium'], ['project-health', 'medium']] },
  ] },
  { id: 'projects', name: 'Project manager', description: 'Today on site, live projects and quality.', groups: [
    { id: 'today', title: 'Today on site', accent: 'azure', tier: 'apex', widgets: [['priorities', 'medium'], ['upcoming', 'medium']] },
    { id: 'live', title: 'Projects', accent: 'navy', tier: 'pillar', widgets: [['projects-count', 'medium'], ['quick-actions', 'medium'], ['projects', 'large'], ['project-health', 'large']] },
    { id: 'quality', title: 'Quality & alerts', accent: 'orange', tier: 'pillar', widgets: [['defects-count', 'medium'], ['alerts', 'medium']] },
  ] },
  { id: 'compact', name: 'At a glance', description: 'One screen of headline figures.', groups: [
    { id: 'glance', title: 'At a glance', accent: 'navy', tier: 'apex', widgets: [['health', 'small'], ['invoices', 'medium'], ['projects-count', 'small'], ['cashflow-count', 'small'], ['alerts', 'medium'], ['priorities', 'medium']] },
  ] },
];

export function presetLayout(id: string): DashboardLayout {
  const preset = DASHBOARD_PRESETS.find(item => item.id === id) ?? DASHBOARD_PRESETS[0]!;
  const order: WidgetId[] = [], options: Partial<Record<WidgetId, WidgetOptions>> = {}, assign: Partial<Record<WidgetId, string>> = {};
  for (const group of preset.groups) for (const [widget, size] of group.widgets) { order.push(widget); options[widget] = { size }; assign[widget] = group.id; }
  const hidden = WIDGET_IDS.filter(widget => !order.includes(widget));
  return { order: [...order, ...hidden], hidden, options, groups: preset.groups.map(({ widgets: _w, ...group }) => group), assign };
}
