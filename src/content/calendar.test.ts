import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarClashes, clashesForRecord, isMine, outdoorWeatherNote, phoneHref, rescheduleRecord, safeMeetingUrl, upcoming } from './calendar';
import { makeRecord } from './platform';
const today = new Date(2026, 9, 13);
const ev = (title: string, date: string, notes = '') => makeRecord('Event', title, { date, notes, category: 'Meeting' });
const recs = [ev('past', '2026-10-12'), ev('late', '2026-10-13', '15:00'), ev('early', '2026-10-13', '09:00'), ev('in month', '2026-11-01'), ev('in year', '2027-06-01')];
test('Week range keeps only today to 7 days ahead, soonest and earliest first', () => { assert.deepEqual(upcoming(recs, today, 'Next 7 days').map(r => r.title), ['early', 'late']); });
test('Wider ranges include later items but never past ones', () => { assert.equal(upcoming(recs, today, 'Next 30 days').length, 3); assert.equal(upcoming(recs, today, 'Next 12 months').length, 4); });
test('My items matches only the assigned person, ignoring case', () => {
  assert.equal(isMine(makeRecord('Event', 'Mine', { person: 'james hartley', responsible: '' }), 'James Hartley'), true);
  assert.equal(isMine(makeRecord('Task', 'Responsible only', { person: 'Unassigned', responsible: 'James Hartley' }), 'James Hartley'), false);
  assert.equal(isMine(makeRecord('Event', 'Someone else', { person: 'Daniel Lee', responsible: 'James Hartley' }), 'James Hartley'), false);
});
test('Clashes require the same bookable person, date and exact start time', () => {
  const a = makeRecord('Event', 'Crew booking', { category: 'Trade Booking', date: '2026-10-14', notes: '09:00', person: 'Daniel Lee', responsible: '' });
  const b = makeRecord('Event', 'Coordination call', { category: 'Call', date: '2026-10-14', notes: '9:00', person: 'daniel lee', responsible: '' });
  const later = makeRecord('Event', 'Later inspection', { category: 'Inspection', date: '2026-10-14', notes: '10:00', person: 'Daniel Lee', responsible: '' });
  const message = makeRecord('Event', 'Message only', { category: 'Message', date: '2026-10-14', notes: '09:00', person: 'Daniel Lee', responsible: '' });
  const groups = calendarClashes([a, b, later, message]);
  assert.equal(groups.length, 1);
  assert.deepEqual(groups[0]?.records.map(record => record.title).sort(), ['Coordination call', 'Crew booking']);
  assert.deepEqual(clashesForRecord([a, later, message], b).map(record => record.title), ['Crew booking']);
});
test('Unassigned or differently dated bookings do not create a clash', () => {
  const a = makeRecord('Event', 'A', { date: '2026-10-14', notes: '09:00', person: 'Unassigned', responsible: '' });
  const b = makeRecord('Event', 'B', { date: '2026-10-14', notes: '09:00', person: 'Unassigned', responsible: '' });
  const c = makeRecord('Event', 'C', { date: '2026-10-15', notes: '09:00', person: 'Daniel Lee', responsible: '' });
  const d = makeRecord('Event', 'D', { date: '2026-10-14', notes: '09:00', person: 'Daniel Lee', responsible: '' });
  assert.deepEqual(calendarClashes([a, b, c, d]), []);
});
test('Rescheduling changes only the date and rejects an invalid drop date', () => {
  const record = ev('Move me', '2026-10-14', '09:00');
  const moved = rescheduleRecord(record, '2026-10-20');
  assert.equal(moved.date, '2026-10-20');
  assert.equal(moved.notes, '09:00');
  assert.equal(moved.title, 'Move me');
  assert.equal(record.date, '2026-10-14');
  assert.throws(() => rescheduleRecord(record, 'next Tuesday'));
});
test('Weather notes appear only for outdoor events with entered text', () => {
  assert.equal(outdoorWeatherNote(makeRecord('Event', 'Pour', { outdoor: true, weatherNote: ' Showers possible ' })), 'Showers possible');
  assert.equal(outdoorWeatherNote(makeRecord('Event', 'Indoor', { outdoor: false, weatherNote: 'Not shown' })), '');
  assert.equal(outdoorWeatherNote(makeRecord('Task', 'Task', { outdoor: true, weatherNote: 'Not shown' })), '');
});
test('Only secure meeting links and plausible phone numbers become actions', () => {
  assert.equal(safeMeetingUrl('https://teams.example.com/meeting'), 'https://teams.example.com/meeting');
  assert.equal(safeMeetingUrl('http://teams.example.com/meeting'), '');
  assert.equal(safeMeetingUrl('javascript:alert(1)'), '');
  assert.equal(phoneHref('0400 000 101'), 'tel:0400000101');
  assert.equal(phoneHref('not a phone'), '');
});
