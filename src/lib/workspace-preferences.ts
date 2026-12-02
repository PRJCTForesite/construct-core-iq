export const WIDGET_IDS = ['health', 'alerts', 'invoices', 'projects-count', 'defects-count', 'cashflow-count', 'priorities', 'upcoming', 'projects', 'insights', 'quick-actions', 'cashflow', 'project-health'] as const;
export type WidgetId = typeof WIDGET_IDS[number];
export type WidgetSize = 'small' | 'medium' | 'large';
export type WidgetColour = 'default' | 'navy' | 'slate' | 'azure' | 'orange';
export type WidgetOptions = { size?: WidgetSize; colour?: WidgetColour };
export const GROUP_ACCENTS = ['navy', 'azure', 'good', 'orange', 'slate'] as const;
export type GroupAccent = typeof GROUP_ACCENTS[number];
export type GroupTier = 'apex' | 'pillar' | 'support';
export type DashboardGroup = { id: string; title: string; accent: GroupAccent; tier: GroupTier };
/** groups/assign are absent until the owner customises grouping or applies a preset; the page defaults apply then. */
export type DashboardLayout = { order: WidgetId[]; hidden: WidgetId[]; options: Partial<Record<WidgetId, WidgetOptions>>; groups?: DashboardGroup[]; assign?: Partial<Record<WidgetId, string>> };
export function defaultLayout(): DashboardLayout { return { order: [...WIDGET_IDS], hidden: [], options: {} }; }
export function normaliseLayout(value: unknown): DashboardLayout {
  if (!value || typeof value !== 'object') return defaultLayout();
  const data = value as { order?: unknown; hidden?: unknown; options?: unknown };
  const valid = (items: unknown): WidgetId[] => Array.isArray(items) ? [...new Set(items.filter((id): id is WidgetId => WIDGET_IDS.includes(id)))] : [];
  const order = valid(data.order);
  const options: DashboardLayout['options'] = {};
  if (data.options && typeof data.options === 'object') {
    for (const id of WIDGET_IDS) {
      const value = (data.options as Record<string, unknown>)[id];
      if (!value || typeof value !== 'object') continue;
      const option = value as WidgetOptions;
      options[id] = {};
      if (option.size && ['small','medium','large'].includes(option.size)) options[id].size = option.size;
      if (option.colour && ['default','navy','slate','azure','orange'].includes(option.colour)) options[id].colour = option.colour;
    }
  }
  const result: DashboardLayout = { order: [...order, ...WIDGET_IDS.filter(id => !order.includes(id))], hidden: valid(data.hidden), options };
  const raw = value as { groups?: unknown; assign?: unknown };
  if (Array.isArray(raw.groups)) {
    const groups: DashboardGroup[] = [];
    for (const item of raw.groups) {
      if (!item || typeof item !== 'object') continue;
      const g = item as Record<string, unknown>;
      if (typeof g['id'] !== 'string' || !g['id'] || g['id'].length > 40 || groups.some(x => x.id === g['id'])) continue;
      const accent = GROUP_ACCENTS.includes(g['accent'] as GroupAccent) ? g['accent'] as GroupAccent : 'slate';
      const tier: GroupTier = g['tier'] === 'apex' || g['tier'] === 'support' ? g['tier'] : 'pillar';
      groups.push({ id: g['id'], title: typeof g['title'] === 'string' ? g['title'].slice(0, 60) : 'Group', accent, tier });
    }
    if (groups.length) {
      result.groups = groups;
      const assign: Partial<Record<WidgetId, string>> = {};
      if (raw.assign && typeof raw.assign === 'object') for (const id of WIDGET_IDS) { const g = (raw.assign as Record<string, unknown>)[id]; if (typeof g === 'string' && groups.some(x => x.id === g)) assign[id] = g; }
      result.assign = assign;
    }
  }
  return result;
}
export function moveWidget(layout: DashboardLayout, from: WidgetId, to: WidgetId): DashboardLayout {
  const order = [...layout.order];
  const start = order.indexOf(from), end = order.indexOf(to);
  if (start < 0 || end < 0) return layout;
  order.splice(start, 1); order.splice(end, 0, from);
  return { ...layout, order };
}
export function preferenceKey(accountId: string, setting: string) { return `foresite.preferences.v1:${encodeURIComponent(accountId)}:${setting}`; }