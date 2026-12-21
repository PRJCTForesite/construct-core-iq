import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRICING_TIERS, ASSURANCE_SERVICES, DELAY_SERVICES, SERVICE_PACKAGES, MOST_REQUESTED, PARTICIPANT_TIERS, PRICING_FAQ, PRICING_COMPARISON } from './pricing';

test('Starter costs $55 per internal user monthly, future target $70, with $550 annual pricing', () => {
  const tier = PRICING_TIERS.find(t => t.id === 'starter');
  assert.equal(tier?.price, 55); assert.equal(tier?.futurePrice, 70); assert.equal(tier?.unit, 'per user / month');
  assert.ok(tier?.annualNote?.includes('$550'));
});
test('Professional costs $100 per internal user monthly, future target $140', () => {
  const tier = PRICING_TIERS.find(t => t.id === 'professional');
  assert.equal(tier?.price, 100); assert.equal(tier?.futurePrice, 140); assert.equal(tier?.unit, 'per user / month');
});
test('Enterprise is $10,000 annually for 10 users; additional users $90 monthly', () => {
  const tier = PRICING_TIERS.find(t => t.id === 'enterprise');
  assert.equal(tier?.price, 10000); assert.equal(tier?.unit, 'per year'); assert.equal(tier?.includedUsers, 10); assert.equal(tier?.additionalUserPrice, 90);
});
test('Guest places per project: Starter 2 clients and 5 trades, Professional 5 and 30, Enterprise 15 and 50', () => assert.deepEqual(PRICING_TIERS.map(t => t.guestPlaces), [{ clients: 2, trades: 5 }, { clients: 5, trades: 30 }, { clients: 15, trades: 50 }]));
test('No plan claims unlimited clients, trades or external users', () => {
  const copy = JSON.stringify([PRICING_TIERS, PRICING_COMPARISON, PRICING_FAQ]).toLowerCase();
  for (const claim of ['unlimited client', 'unlimited trade', 'unlimited external', 'unlimitedexternalusers']) assert.ok(!copy.includes(claim), claim);
});
test('Comparison lists client and trade places per project', () => {
  assert.deepEqual(PRICING_COMPARISON.find(r => r.feature === 'Client Portal'), { feature: 'Client Portal', starter: 'Up to 2 clients per project', professional: 'Up to 5 clients per project', enterprise: 'Up to 15 clients per project' });
  assert.deepEqual(PRICING_COMPARISON.find(r => r.feature === 'Trade Portal'), { feature: 'Trade Portal', starter: 'Up to 5 trades per project', professional: 'Up to 30 trades per project', enterprise: 'Up to 50 trades per project' });
});
test('FAQ explains free client and trade places and that only staff are paid users', () => {
  const answer = PRICING_FAQ.find(f => f.question === 'Do clients and trades cost extra?')?.answer ?? '';
  assert.ok(answer.includes('Starter 2 clients and 5 trades, Professional 5 and 30, Enterprise 15 and 50')); assert.ok(answer.endsWith('Only your own staff count as paid users.'));
});
const expected = [
  ['Project Review', 750, 1500], ['Delivery Review', 1500, 3500], ['Project Risk Assessment', 1000, 2500], ['Project Health Review', 1250, 3000],
  ['Construction Programme Review', 750, 2000], ['Delay Analysis', 1500, 5000], ['EOT Assessment', 1250, 3500], ['Notice Management', 350, 900],
  ['Project Assurance Monthly', 1500, 1500], ['Delivery Oversight', 2500, 2500], ['Delay Watch', 750, 750], ['Project Recovery', 3500, 7500], ['Claims Preparation', 2500, 6000],
] as const;
for (const [name, min, max] of expected) test(`${name} retains the supplied fee range`, () => {
  const service = [...ASSURANCE_SERVICES, ...DELAY_SERVICES, ...SERVICE_PACKAGES].find(s => s.name === name);
  assert.equal(service?.min, min); assert.equal(service?.max, max);
});
test('Notice Management fees recur per month per project', () => assert.equal(DELAY_SERVICES.find(s => s.name === 'Notice Management')?.unit, 'per month / project'));
test('Delay Analysis upper fee is $5,000+', () => assert.equal(DELAY_SERVICES.find(s => s.name === 'Delay Analysis')?.plus, true));
test('Three ongoing advisory packages recur monthly', () => assert.deepEqual(SERVICE_PACKAGES.filter(s => s.unit === 'per month').map(s => s.name), ['Project Assurance Monthly', 'Delivery Oversight', 'Delay Watch']));
test('The six requested launch offerings are highlighted', () => assert.deepEqual(MOST_REQUESTED.map(s => s.name).sort(), ['Project Health Review', 'Delivery Review', 'Project Risk Assessment', 'Construction Programme Review', 'EOT Assessment', 'Notice Management'].sort()));
test('Sponsored Pro seats: Starter 0, Professional 1, Enterprise 20', () => assert.deepEqual(PRICING_TIERS.map(t => t.sponsoredSeats), [0, 1, 20]));
test('Comparison lists sponsored Pro seats', () => assert.deepEqual(PRICING_COMPARISON.find(r => r.feature === 'Sponsored Pro seats'), { feature: 'Sponsored Pro seats', starter: '—', professional: '1', enterprise: '20' }));
test('Participant Free costs $0', () => assert.equal(PARTICIPANT_TIERS.find(t => t.id === 'free')?.price, 0));
test('Participant Pro costs $40 and every feature is coming soon', () => {
  const pro = PARTICIPANT_TIERS.find(t => t.id === 'participant-pro');
  assert.equal(pro?.price, 40); assert.equal(pro?.comingSoon, true); assert.ok(pro?.features.length); assert.ok(pro?.features.every(f => f.comingSoon));
});
test('FAQ covers GST and annual discount', () => {
  const qs = PRICING_FAQ.map(f => f.question);
  assert.ok(qs.includes('Do prices include GST?')); assert.ok(qs.includes('Is there an annual discount?'));
});
