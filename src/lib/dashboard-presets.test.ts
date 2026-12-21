import { describe, expect, it } from 'vitest';
import { DASHBOARD_PRESETS, packRows, presetLayout } from './dashboard-presets';
import { normaliseLayout } from './workspace-preferences';

describe('dashboard packing', () => {
  it('fills every row to the full width so rows end level', () => {
    const placed = packRows([{ id: 'invoices', size: 'small' }, { id: 'cashflow', size: 'medium' }, { id: 'health', size: 'small' }, { id: 'alerts', size: 'medium' }], 4);
    expect(placed.map(p => [p.cols, p.rows])).toEqual([[1, 2], [2, 2], [1, 2], [4, 2]]);
  });
  it('keeps small to-do and quality tiles at half a normal small tile height', () => {
    const placed=packRows([{id:'health',size:'medium'},{id:'upcoming',size:'small'},{id:'defects-count',size:'small'}],4,true);
    expect(placed.find(p=>p.id==='upcoming')?.rows).toBe(1);
    expect(placed.find(p=>p.id==='defects-count')?.rows).toBe(1);
    expect(placed.find(p=>p.id==='health')?.rows).toBe(4);
  });
  it('keeps every widget in a preset exactly once', () => {
    for (const preset of DASHBOARD_PRESETS) { const layout = presetLayout(preset.id); expect(new Set(layout.order).size).toBe(layout.order.length); }
  });
  it('keeps saved custom groups and drops assignments to unknown groups', () => {
    const layout = normaliseLayout({ order: [], hidden: [], groups: [{ id: 'mine', title: 'Mine', accent: 'azure', tier: 'pillar' }], assign: { invoices: 'mine', alerts: 'gone' } });
    expect(layout.groups?.[0]?.title).toBe('Mine');
    expect(layout.assign).toEqual({ invoices: 'mine' });
  });
});
