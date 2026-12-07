import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upcoming } from './calendar';
import { makeRecord } from './platform';
const today = new Date(2026, 9, 13);
const ev = (title: string, date: string, notes = '') => makeRecord('Event', title, { date, notes, category: 'Meeting' });
const recs = [ev('past', '2026-10-12'), ev('late', '2026-10-13', '15:00'), ev('early', '2026-10-13', '09:00'), ev('in month', '2026-11-01'), ev('in year', '2027-06-01')];
test('Week range keeps only today to 7 days ahead, soonest and earliest first', () => { assert.deepEqual(upcoming(recs, today, 'Next 7 days').map(r => r.title), ['early', 'late']); });
test('Wider ranges include later items but never past ones', () => { assert.equal(upcoming(recs, today, 'Next 30 days').length, 3); assert.equal(upcoming(recs, today, 'Next 12 months').length, 4); });
