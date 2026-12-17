import { describe, expect, it } from 'vitest';
import { createApiClient } from './api/apiClient';
import { createDashboardApi, dashboardDefaultPath } from './api/foresiteApi';
import { dashboardSaveBody, isOverdue, layoutSourceLabel, projectOnTrack, resolveDashboardLayout, widgetEntry } from './dashboard-live';
import { presetLayout } from './dashboard-presets';

const custom = { order: ['alerts', 'health'], hidden: ['insights'], options: { alerts: { size: 'large' } } };
function recorder(reply: unknown = {}) {
  const calls: { url: string; method: string; body: unknown; headers: Headers }[] = [];
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(input), method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined, headers: new Headers(init?.headers) });
    return new Response(JSON.stringify(reply), { status: 200 });
  }) as typeof globalThis.fetch;
  return { calls, api: createDashboardApi(createApiClient({ baseUrl: 'https://api.example.test', fetch, getAccessToken: () => 'token', getOrganisationId: () => '7' })) };
}

describe('choosing the dashboard layout', () => {
  it('uses the personal layout when one is saved', () => {
    const layout = resolveDashboardLayout({ layout: custom, preset_id: 'overview' });
    expect(layout.order.slice(0, 2)).toEqual(['alerts', 'health']);
    expect(layout.hidden).toEqual(['insights']);
    expect(layout.options.alerts).toEqual({ size: 'large' });
    expect(layoutSourceLabel('personal', 'Owner')).toBe('Your layout');
  });
  it('uses the company default for the role when that is what the server returns', () => {
    const layout = resolveDashboardLayout({ layout: { ...custom, order: ['projects'] }, preset_id: 'overview' });
    expect(layout.order[0]).toBe('projects');
    expect(layoutSourceLabel('organisation_default', 'Project Manager')).toBe('Company default for Project Manager');
  });
  it('falls back to the named preset when the layout is null', () => {
    expect(resolveDashboardLayout({ layout: null, preset_id: 'financial' })).toEqual(presetLayout('financial'));
    expect(layoutSourceLabel('preset', 'Owner')).toBe('Default layout');
  });
});

describe('dashboard API calls', () => {
  it('saves the personal layout as { layout, collapsed_sections } with the organisation header', async () => {
    const { api, calls } = recorder({ source: 'personal', layout: custom });
    await api.saveMine(dashboardSaveBody(presetLayout('overview'), ['financial', 'financial', 'tools']));
    const [call] = calls;
    expect(call?.method).toBe('PUT');
    expect(call?.url).toBe('https://api.example.test/me/dashboard');
    expect(Object.keys(call?.body as object).sort()).toEqual(['collapsed_sections', 'layout']);
    expect((call?.body as { collapsed_sections: string[] }).collapsed_sections).toEqual(['financial', 'tools']);
    expect((call?.body as { layout: unknown }).layout).toEqual(presetLayout('overview'));
    expect(call?.headers.get('X-Organisation-Id')).toBe('7');
    expect(call?.headers.get('Authorization')).toBe('Bearer token');
  });
  it('URL-encodes a role with a space', async () => {
    expect(dashboardDefaultPath('Project Manager')).toBe('/dashboard/defaults/Project%20Manager');
    const { api, calls } = recorder();
    await api.saveDefault('Project Manager', presetLayout('projects'));
    await api.removeDefault('Project Manager');
    expect(calls.map(call => `${call.method} ${call.url}`)).toEqual(['PUT https://api.example.test/dashboard/defaults/Project%20Manager', 'DELETE https://api.example.test/dashboard/defaults/Project%20Manager']);
    expect(calls[0]?.body).toEqual({ layout: presetLayout('projects') });
  });
});

describe('reading overview widgets', () => {
  it('reports a widget that is not built yet with its reason', () => {
    expect(widgetEntry({ widgets: { health: { available: false, reason: 'The business health score is not built yet.' } } }, 'health')).toEqual({ kind: 'unavailable', reason: 'The business health score is not built yet.' });
  });
  it('treats a due date before the as_of date as overdue, and the same day as not', () => {
    expect(isOverdue('2026-12-16', '2026-12-17')).toBe(true);
    expect(isOverdue('2026-12-17', '2026-12-17')).toBe(false);
  });
  it("uses the server's on_track flag", () => {
    expect(projectOnTrack({ on_track: false, work_progress_percent: 90, programme_progress_percent: 10 })).toBe(false);
    expect(projectOnTrack({ on_track: true })).toBe(true);
  });
});
