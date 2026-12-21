/** Billing with Stripe. Card details are only ever entered on Stripe's own pages, never in Foresite. */
import type { ApiClient } from '@/lib/api/apiClient';

export type BillingInterval = 'month' | 'year';
export type BillingPlan = { plan: string; label: string; month?: number | null; year?: number | null; per?: string | null; includes_users?: number | null; extra_user_year?: number | null };
export type BillingPlans = { currency?: string; prices_include_gst?: boolean; trial_days?: number; annual_months_free?: number; plans: BillingPlan[] };
export type Billing = {
  billing_required?: boolean; plan?: string | null; status?: string | null; can_make_changes?: boolean; interval?: BillingInterval | null;
  trial_end?: string | number | null; current_period_end?: string | number | null; cancel_at_period_end?: boolean | null;
  payment_failed_at?: string | number | null; grace_ends_at?: string | number | null; grace_days?: number | null;
  seats_billed?: number | null; seats_used?: number | null; trial_available?: boolean | null; plans_offered?: string[] | null;
  can_manage?: boolean | null; has_billing_account?: boolean | null;
};
export const TEST_PLAN: BillingPlan = { plan: 'test', label: 'Test plan', month: 1, per: 'company' };

export function createBillingApi(client: ApiClient) {
  return {
    plans: () => client.get<BillingPlans>('/billing/plans'),
    get: () => client.get<Billing>('/billing'),
    checkout: (plan: string, interval: BillingInterval) => client.post<{ url?: string; trial_days?: number }>('/billing/checkout', { plan, interval }),
    portal: () => client.post<{ url?: string }>('/billing/portal', {}),
  };
}
export type BillingApi = ReturnType<typeof createBillingApi>;

export const aud = (value: number) => `A$${value.toLocaleString('en-AU')}`;
export const usersLabel = (count: number) => `${count} ${count === 1 ? 'user' : 'users'}`;
/** Enterprise has no monthly price, so it is always yearly. */
export const planInterval = (plan: BillingPlan, wanted: BillingInterval): BillingInterval => (plan.month == null ? 'year' : plan.year == null ? 'month' : wanted);

/** "A$55 per user / month (ex GST)", "A$550 per user / year, 2 months free" and the Enterprise wording. */
export function planPriceLine(plan: BillingPlan, wanted: BillingInterval, monthsFree = 2): string {
  const interval = planInterval(plan, wanted);
  if (plan.per === 'user') {
    return interval === 'month' ? `${aud(plan.month ?? 0)} per user / month (ex GST)` : `${aud(plan.year ?? 0)} per user / year, ${monthsFree} months free`;
  }
  if (interval === 'month') return `${aud(plan.month ?? 0)} / month (ex GST)`;
  const included = plan.includes_users ? ` incl. ${usersLabel(plan.includes_users)}` : '';
  const extra = plan.extra_user_year ? `, then ${aud(plan.extra_user_year)} per extra user / year` : '';
  return `${aud(plan.year ?? 0)} / year${included}${extra}`;
}
/** The total before GST for this many staff seats. */
export function planTotal(plan: BillingPlan, wanted: BillingInterval, seats: number): number {
  const interval = planInterval(plan, wanted);
  const count = Math.max(1, Math.floor(seats) || 1);
  if (plan.per === 'user') return (interval === 'month' ? plan.month ?? 0 : plan.year ?? 0) * count;
  if (interval === 'month') return plan.month ?? 0;
  return (plan.year ?? 0) + Math.max(0, count - (plan.includes_users ?? count)) * (plan.extra_user_year ?? 0);
}
export const planTotalLine = (plan: BillingPlan, wanted: BillingInterval, seats: number) => `${aud(planTotal(plan, wanted, seats))} per ${planInterval(plan, wanted)} (ex GST)`;
/** The plans this company may buy, in the server's order. The private test plan is listed separately. */
export const offeredPlans = (plans: BillingPlan[], offered: string[] | null | undefined) => plans.filter(plan => (offered ?? []).includes(plan.plan) && plan.plan !== 'test');
export const offersTestPlan = (offered: string[] | null | undefined) => (offered ?? []).includes('test');
export const trialMessage = (trialAvailable: boolean | null | undefined, days = 14) => trialAvailable === false
  ? 'Your card will be charged today.'
  : `${days}-day free trial. Your card is needed now but won't be charged until the trial ends. Cancel any time before then.`;

/** Dates arrive as ISO text or as seconds since 1970 (Stripe's format). */
export function billingDate(value: string | number | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = typeof value === 'number' ? new Date(value < 1e12 ? value * 1000 : value) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}
export const localDate = (value: string | number | null | undefined) => billingDate(value)?.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) ?? 'soon';

export const isLive = (status: string | null | undefined) => status === 'trialing' || status === 'active';
export const hasSubscription = (billing: Billing) => Boolean(billing.status && billing.status !== 'none' && billing.status !== 'canceled' && billing.status !== 'incomplete_expired');
export function statusBadge(status: string | null | undefined): { label: string; tone: 'good' | 'info' | 'bad' | 'muted' } {
  switch (status) {
    case 'trialing': return { label: 'Trial', tone: 'info' };
    case 'active': return { label: 'Active', tone: 'good' };
    case 'past_due': case 'unpaid': return { label: 'Payment failed', tone: 'bad' };
    case 'canceled': return { label: 'Cancelled', tone: 'muted' };
    case 'incomplete': return { label: 'Awaiting payment', tone: 'muted' };
    default: return { label: 'No subscription', tone: 'muted' };
  }
}
/** The one line under the plan name: trial end, cancellation date or renewal date. */
export function statusLine(billing: Billing): string | null {
  if (billing.cancel_at_period_end && billing.current_period_end) return `Cancels on ${localDate(billing.current_period_end)}. You can undo this in Manage billing.`;
  if (billing.status === 'trialing') return `Free trial ends ${localDate(billing.trial_end)}. Your card will be charged then.`;
  if (billing.status === 'active' && billing.current_period_end) return `Renews ${localDate(billing.current_period_end)}.`;
  return null;
}

export type BillingBanner = { id: 'inactive' | 'past-due' | 'trial-ending'; tone: 'red' | 'warning' | 'info'; text: string; action: { label: string; to: 'billing' | 'portal' } | null; dismissible: boolean };
const DAY = 86_400_000;
/** The single app-wide banner for this billing state, most serious first. Only admins get an action. */
export function billingBanner(billing: Billing | null, now = Date.now()): BillingBanner | null {
  if (!billing) return null;
  const admin = billing.can_manage === true;
  if (billing.billing_required && billing.can_make_changes === false) return { id: 'inactive', tone: 'red', text: 'Subscription inactive: view only.', action: admin ? { label: 'Choose a plan', to: 'billing' } : null, dismissible: false };
  if (billing.status === 'past_due') return { id: 'past-due', tone: 'warning', text: `Your last payment failed. Update your card by ${localDate(billing.grace_ends_at)} to keep making changes.`, action: admin ? { label: 'Update payment', to: 'portal' } : null, dismissible: true };
  const trialEnd = billingDate(billing.trial_end)?.getTime();
  if (billing.status === 'trialing' && trialEnd !== undefined && trialEnd - now <= 3 * DAY) return { id: 'trial-ending', tone: 'info', text: `Your free trial ends ${localDate(billing.trial_end)}.`, action: admin ? { label: 'Billing', to: 'billing' } : null, dismissible: true };
  return null;
}

/** After Stripe Checkout: Stripe confirms in the background, so ask every 2 seconds for up to 20 seconds. */
export async function waitForSubscription(get: () => Promise<Billing>, options: { everyMs?: number; forMs?: number; sleep?: (ms: number) => Promise<void> } = {}): Promise<{ confirmed: boolean; billing: Billing | null }> {
  const everyMs = options.everyMs ?? 2000;
  const forMs = options.forMs ?? 20000;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)));
  let billing: Billing | null = null;
  for (let waited = 0; ; waited += everyMs) {
    try { billing = await get(); if (isLive(billing.status)) return { confirmed: true, billing }; } catch { /* keep trying until time runs out */ }
    if (waited + everyMs > forMs) return { confirmed: false, billing };
    await sleep(everyMs);
  }
}

export const WEEK_MS = 7 * DAY;
/** Free clients and trades see the Participant Pro card at most once a week, and never once they have a plan. */
export function showParticipantNudge(input: { outside: boolean; billing: Billing | null; lastShown: number | null; now: number }) {
  if (!input.outside || !input.billing || isLive(input.billing.status)) return false;
  return input.lastShown === null || input.now - input.lastShown >= WEEK_MS;
}
