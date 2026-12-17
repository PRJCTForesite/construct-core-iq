import { presetLayout } from './dashboard-presets';
import { normaliseLayout, type DashboardLayout } from './workspace-preferences';
import type { ApiDashboard, ApiDashboardOverview, DashboardSaveBody, DashboardSource } from './api/foresiteApi';

/** Browser-safe rules for the live dashboard: which layout applies and how overview widgets are read. */
export const DEFAULT_ROLES = ['Owner', 'Administrator', 'Project Manager', 'Supervisor', 'Trade', 'Client'] as const;

/** A saved layout (personal or company default) wins; otherwise the named preset applies. */
export function resolveDashboardLayout(dashboard: Pick<ApiDashboard, 'layout' | 'preset_id'>): DashboardLayout {
  return dashboard.layout != null ? normaliseLayout(dashboard.layout) : presetLayout(dashboard.preset_id ?? 'overview');
}

export function collapsedSections(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string'))] : [];
}

export function dashboardSaveBody(layout: DashboardLayout, collapsed: readonly string[]): DashboardSaveBody {
  return { layout: normaliseLayout(layout), collapsed_sections: collapsedSections(collapsed) };
}

export function layoutSourceLabel(source: DashboardSource, role?: string | null) {
  if (source === 'personal') return 'Your layout';
  if (source === 'organisation_default') return role ? `Company default for ${role}` : 'Company default';
  return 'Default layout';
}

export function canManageDefaults(role?: string | null) {
  const value = (role ?? '').trim().toLowerCase();
  return value === 'owner' || value === 'administrator';
}

export type Fields = Record<string, unknown>;
export type WidgetEntry = { kind: 'unavailable'; reason: string } | { kind: 'ready'; data: Fields } | { kind: 'missing' };

export function widgetEntry(overview: ApiDashboardOverview | null | undefined, id: string): WidgetEntry {
  const value = overview?.widgets?.[id];
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { kind: 'missing' };
  const data = value as Fields;
  if (data['available'] === false) return { kind: 'unavailable', reason: typeof data['reason'] === 'string' ? data['reason'] : '' };
  return { kind: 'ready', data };
}

/** First present text value among the given field names. */
export function text(data: Fields, ...keys: string[]): string {
  for (const key of keys) { const value = data[key]; if (typeof value === 'string' && value.trim()) return value; if (typeof value === 'number') return String(value); }
  return '';
}
export function figure(data: Fields, ...keys: string[]): number | null {
  for (const key of keys) { const value = data[key]; const n = typeof value === 'string' && value.trim() ? Number(value) : value; if (typeof n === 'number' && Number.isFinite(n)) return n; }
  return null;
}
export function rows(data: Fields, key = 'items'): Fields[] {
  const value = data[key];
  return Array.isArray(value) ? value.filter((item): item is Fields => Boolean(item) && typeof item === 'object' && !Array.isArray(item)) : [];
}

export const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
/** Overdue means the due date is before today; due today is not overdue. */
export function isOverdue(dueDate: string, today: string) { return Boolean(dueDate) && dueDate.slice(0, 10) < today.slice(0, 10); }
export function formatDue(dueDate: string) {
  const [y, m, d] = dueDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return dueDate || 'No due date';
  return new Date(y, m - 1, d).toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });
}

/** Uses the server's flag when it sends one; otherwise no overdue tasks and work at or ahead of programme. */
export function projectOnTrack(item: Fields): boolean {
  if (typeof item['on_track'] === 'boolean') return item['on_track'];
  const status = text(item, 'status', 'health', 'health_status').toLowerCase().replace(/[_-]+/g, ' ');
  if (status) return status === 'on track' || status === 'good' || status === 'healthy';
  const work = figure(item, 'work_progress_percent') ?? 0, programme = figure(item, 'programme_progress_percent') ?? 0;
  return (figure(item, 'overdue_task_count', 'overdue_tasks', 'overdue_count') ?? 0) === 0 && work >= programme;
}
