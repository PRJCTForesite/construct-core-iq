import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ApiError } from '@/lib/api/apiClient';
import { PlanChoices } from '@/components/billing/PlanPicker';
import { noticeContent, SUBSCRIPTION_INACTIVE } from '@/components/billing/LiveNotices';
import { billingBanner, planPriceLine, planTotal, planTotalLine, showParticipantNudge, statusBadge, statusLine, trialMessage, waitForSubscription, WEEK_MS, type Billing, type BillingPlans } from './billing';
import { isNoticeError, noticeFromReply } from './liveClient';
import { inviteOutcome, placesFull, placesLine, teamFromApi } from './projectTeam';

const PLANS: BillingPlans = { currency: 'AUD', prices_include_gst: false, trial_days: 14, annual_months_free: 2, plans: [
  { plan: 'starter', label: 'Starter', month: 55, year: 550, per: 'user' }, { plan: 'professional', label: 'Professional', month: 100, year: 1000, per: 'user' },
  { plan: 'enterprise', label: 'Enterprise', year: 10000, per: 'company', includes_users: 10, extra_user_year: 1080 }, { plan: 'participant_pro', label: 'Participant Pro', month: 40, year: 400, per: 'user' } ] };
const plan = (id: string) => { const found = PLANS.plans.find(item => item.plan === id); if (!found) throw new Error(id); return found; };
const NOW = Date.parse('2026-12-21T00:00:00Z');

describe('plan picker prices', () => {
  it('words monthly, yearly and Enterprise prices as the brief says', () => {
    expect(planPriceLine(plan('starter'), 'month')).toBe('A$55 per user / month (ex GST)');
    expect(planPriceLine(plan('starter'), 'year')).toBe('A$550 per user / year, 2 months free');
    for (const interval of ['month', 'year'] as const) expect(planPriceLine(plan('enterprise'), interval)).toBe('A$10,000 / year incl. 10 users, then A$1,080 per extra user / year');
  });
  it('totals by staff seats for the chosen period', () => {
    expect(planTotal(plan('starter'), 'month', 3)).toBe(165);
    expect(planTotal(plan('starter'), 'year', 3)).toBe(1650);
    expect(planTotal(plan('professional'), 'month', 1)).toBe(100);
    expect(planTotal(plan('professional'), 'year', 4)).toBe(4000);
    expect(planTotal(plan('enterprise'), 'month', 8)).toBe(10000);
    expect(planTotal(plan('enterprise'), 'year', 12)).toBe(12160);
    expect(planTotalLine(plan('starter'), 'year', 3)).toBe('A$1,650 per year (ex GST)');
  });
  it('shows only the offered plans, the seat count, the trial message and the private test plan', () => {
    const builder: Billing = { plans_offered: ['starter', 'professional', 'enterprise', 'test'], seats_used: 1, trial_available: true };
    const monthly = renderToStaticMarkup(<PlanChoices plans={PLANS} billing={builder} interval="month" selected={null} onInterval={() => {}} onSelect={() => {}} />);
    expect(monthly).toContain("14-day free trial. Your card is needed now but won&#x27;t be charged until the trial ends. Cancel any time before then.");
    expect(monthly).toContain('1 user'); expect(monthly).toContain('A$55 per month (ex GST)'); expect(monthly).not.toContain('Participant Pro');
    expect(monthly).toContain('A$1/month, no trial (only visible to you)');
    const yearly = renderToStaticMarkup(<PlanChoices plans={PLANS} billing={{ ...builder, seats_used: 3, plans_offered: ['starter', 'professional', 'enterprise'] }} interval="year" selected="starter" onInterval={() => {}} onSelect={() => {}} />);
    expect(yearly).toContain('A$550 per user / year, 2 months free'); expect(yearly).toContain('3 users'); expect(yearly).toContain('A$1,650 per year (ex GST)'); expect(yearly).not.toContain('only visible to you');
    const trade = renderToStaticMarkup(<PlanChoices plans={PLANS} billing={{ plans_offered: ['participant_pro'], seats_used: 2, trial_available: false }} interval="month" selected={null} onInterval={() => {}} onSelect={() => {}} />);
    expect(trade).toContain('Participant Pro'); expect(trade).not.toContain('Starter'); expect(trade).toContain('Your card will be charged today.'); expect(trade).toContain('A$80 per month (ex GST)');
    expect(trialMessage(false)).toBe('Your card will be charged today.');
  });
});

describe('after Stripe Checkout', () => {
  it('asks every 2 seconds until the subscription is trialing or active', async () => {
    const waits: number[] = []; const replies: Billing[] = [{ status: 'incomplete' }, { status: 'incomplete' }, { status: 'trialing' }];
    const result = await waitForSubscription(async () => replies.shift() ?? { status: 'none' }, { sleep: async ms => { waits.push(ms); } });
    expect(result.confirmed).toBe(true); expect(waits).toEqual([2000, 2000]);
  });
  it('gives up after 20 seconds, even when a request fails, so the page can offer Refresh', async () => {
    let calls = 0; let waited = 0;
    const result = await waitForSubscription(async () => { calls += 1; if (calls === 2) throw new Error('offline'); return { status: 'incomplete' }; }, { sleep: async ms => { waited += ms; } });
    expect(result.confirmed).toBe(false); expect(waited).toBe(20000); expect(calls).toBe(11);
  });
});

describe('billing banners and status', () => {
  const trial = (days: number): Billing => ({ status: 'trialing', can_make_changes: true, billing_required: true, trial_end: new Date(NOW + days * 86_400_000).toISOString() });
  it('trial ending within 3 days: info banner, with a Billing link for admins only', () => {
    expect(billingBanner(trial(5), NOW)).toBeNull();
    expect(billingBanner({ ...trial(2), can_manage: true }, NOW)).toMatchObject({ id: 'trial-ending', tone: 'info', dismissible: true, action: { to: 'billing' } });
    expect(billingBanner(trial(2), NOW)?.action).toBeNull();
    expect(billingBanner(trial(2), NOW)?.text).toMatch(/^Your free trial ends \d/);
  });
  it('past due: warning banner with Update payment for admins', () => {
    const banner = billingBanner({ status: 'past_due', can_make_changes: true, billing_required: true, can_manage: true, grace_ends_at: '2026-12-28T00:00:00Z' }, NOW);
    expect(banner).toMatchObject({ id: 'past-due', tone: 'warning', dismissible: true, action: { label: 'Update payment', to: 'portal' } });
    expect(banner?.text).toContain('Your last payment failed. Update your card by'); expect(banner?.text).toContain('to keep making changes.');
  });
  it('inactive: red view-only banner that cannot be dismissed, Choose a plan for admins', () => {
    for (const status of ['none', 'canceled', 'unpaid', 'past_due']) expect(billingBanner({ status, billing_required: true, can_make_changes: false, can_manage: true }, NOW)).toMatchObject({ id: 'inactive', tone: 'red', text: 'Subscription inactive: view only.', dismissible: false, action: { label: 'Choose a plan' } });
    expect(billingBanner({ status: 'none', billing_required: true, can_make_changes: false, can_manage: false }, NOW)?.action).toBeNull();
  });
  it('no banner for an active subscription or a free trade or client company', () => {
    expect(billingBanner({ status: 'active', billing_required: true, can_make_changes: true }, NOW)).toBeNull();
    expect(billingBanner({ status: 'none', billing_required: false, can_make_changes: true }, NOW)).toBeNull();
    expect(billingBanner(null, NOW)).toBeNull();
  });
  it('names each status and the date that matters', () => {
    expect([statusBadge('trialing').label, statusBadge('active').label, statusBadge('past_due').label, statusBadge('canceled').label]).toEqual(['Trial', 'Active', 'Payment failed', 'Cancelled']);
    expect(statusLine({ status: 'trialing', trial_end: 1798761600 })).toMatch(/^Free trial ends \d+ \w+ \d{4}\. Your card will be charged then\.$/);
    expect(statusLine({ status: 'active', current_period_end: '2027-01-21T00:00:00Z' })).toMatch(/^Renews .*2027\.$/);
    expect(statusLine({ status: 'active', cancel_at_period_end: true, current_period_end: '2027-01-21T00:00:00Z' })).toMatch(/^Cancels on /);
  });
});

describe('402 and 409 replies that open a card', () => {
  const url = 'https://api.test/projects/7/team';
  it('402 subscription_required opens the view-only card; admins get Choose a plan, others are told who to ask', () => {
    const notice = noticeFromReply(402, { detail: { code: 'subscription_required', message: 'x' } }, url);
    expect(notice).toEqual({ code: 'subscription_required' });
    if (!notice) return;
    expect(noticeContent(notice, true)).toMatchObject({ message: SUBSCRIPTION_INACTIVE, buttons: ['choose-plan'], note: null });
    expect(noticeContent(notice, false)).toMatchObject({ message: "Your company's subscription isn't active. You can still view everything.", buttons: [], note: "Ask your company's Owner or Administrator to update billing" });
    expect(isNoticeError(new ApiError('x', 402, { code: 'subscription_required' }))).toBe(true);
  });
  it('402 upgrade_required is left alone, so the existing upgrade card still shows', () => {
    expect(noticeFromReply(402, { detail: { code: 'upgrade_required', label: 'Participant Pro' } }, url)).toBeNull();
    expect(isNoticeError(new ApiError('x', 402, { code: 'upgrade_required' }))).toBe(false);
  });
  it('409 guest_limit shows the server message with Manage trades, plus See plans for admins', () => {
    const message = 'This project has all 5 trade places the Starter plan includes.';
    const notice = noticeFromReply(409, { detail: { code: 'guest_limit', kind: 'trade', limit: 5, used: 5, plan: 'starter', message } }, url);
    expect(notice).toEqual({ code: 'guest_limit', kind: 'trade', message, projectId: '7' });
    if (!notice) return;
    expect(noticeContent(notice, true)).toMatchObject({ message, manageLabel: 'Manage trades', buttons: ['manage', 'see-plans'] });
    expect(noticeContent(notice, false).buttons).toEqual(['manage']);
    expect(noticeContent({ code: 'guest_limit', kind: 'client', message, projectId: null }, true).manageLabel).toBe('Manage clients');
    expect(noticeFromReply(409, { detail: 'User already assigned to project' }, url)).toBeNull();
    expect(noticeFromReply(409, { detail: { code: 'company_people_limit', message: 'x' } }, url)).toBeNull();
  });
});

describe('guest places and project team', () => {
  it('reads the team reply, including people with no name', () => {
    const team = teamFromApi([{ project_user_id: 12, user_id: 5, email: 'owner@builder.com', first_name: 'Sam', last_name: 'Owner', role: 'Project Manager' }, { project_user_id: 13, user_id: 9, email: 'owner@spark.com', first_name: 'Spark', last_name: null, role: 'Trade Contractor' }, { project_user_id: 14, user_id: 11, email: 'c@home.com', first_name: null, last_name: null, role: 'Client' }]);
    expect(team).toEqual([{ userId: '5', name: 'Sam Owner', email: 'owner@builder.com', role: 'Project Manager', guest: null }, { userId: '9', name: 'Spark', email: 'owner@spark.com', role: 'Trade Contractor', guest: 'trade' }, { userId: '11', name: 'c@home.com', email: 'c@home.com', role: 'Client', guest: 'client' }]);
  });
  it('words the places lines and marks a kind full only when every place is used', () => {
    expect(placesLine('Client', { used: 1, limit: 2 })).toBe('Client places: 1 of 2 used');
    expect(placesLine('Trade', { used: 3, limit: 5 })).toBe('Trade places: 3 of 5 used');
    expect(placesFull({ used: 3, limit: 5 })).toBe(false); expect(placesFull({ used: 5, limit: 5 })).toBe(true);
  });
  it('invitations: emailed, or the copy-link fallback built as {site}/accept-invite?token=', () => {
    expect(inviteOutcome({ email_sent: true, token: 'abc' }, 'new@trade.com', 'https://foresiteos.com.au')).toEqual({ emailed: true, message: 'Invitation emailed to new@trade.com', link: null });
    expect(inviteOutcome({ email_sent: false, token: 'abc 1' }, 'new@trade.com', 'https://foresiteos.com.au/')).toEqual({ emailed: false, message: "We couldn't email it. Copy the invite link instead", link: 'https://foresiteos.com.au/accept-invite?token=abc%201' });
  });
  it('Participant Pro card: free clients and trades only, at most once a week', () => {
    const free: Billing = { status: 'none' };
    expect(showParticipantNudge({ outside: true, billing: free, lastShown: null, now: NOW })).toBe(true);
    expect(showParticipantNudge({ outside: true, billing: free, lastShown: NOW - WEEK_MS + 1000, now: NOW })).toBe(false);
    expect(showParticipantNudge({ outside: true, billing: free, lastShown: NOW - WEEK_MS, now: NOW })).toBe(true);
    expect(showParticipantNudge({ outside: false, billing: free, lastShown: null, now: NOW })).toBe(false);
    expect(showParticipantNudge({ outside: true, billing: { status: 'active' }, lastShown: null, now: NOW })).toBe(false);
    expect(showParticipantNudge({ outside: true, billing: null, lastShown: null, now: NOW })).toBe(false);
  });
});

describe('card details', () => {
  it('no card number, expiry or security-code input exists anywhere in the app', () => {
    const files: string[] = [];
    const walk = (dir: string) => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name)) files.push(path); } };
    walk(join(process.cwd(), 'src'));
    expect(files.length).toBeGreaterThan(100);
    const banned = /card-number|card-expiry|card-ccv|card-cvc|cc-number|cc-exp|cc-csc|Card Number|Name On Card|\bCCV\b|\bCVC\b|4242 4242/i;
    expect(files.filter(path => banned.test(readFileSync(path, 'utf8')))).toEqual([]);
  });
});
