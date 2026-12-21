import { CardGridSkeleton } from "@/components/app/PageSkeleton";
import { useEffect, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { isApiErrorCode } from "@/lib/api/apiClient";
import { createBillingApi, offeredPlans, offersTestPlan, planInterval, planPriceLine, planTotalLine, TEST_PLAN, trialMessage, usersLabel, type Billing, type BillingInterval, type BillingPlan, type BillingPlans } from "@/lib/services/billing";
import { liveClient } from "@/lib/services/liveClient";

/** What the picker shows for a set of plans; kept apart from the requests so it can be checked on its own. */
export function PlanChoices({ plans, billing, interval, selected, onInterval, onSelect }: { plans: BillingPlans; billing: Billing; interval: BillingInterval; selected: string | null; onInterval: (interval: BillingInterval) => void; onSelect: (plan: string) => void }) {
  const offered = offeredPlans(plans.plans, billing.plans_offered);
  const seats = Math.max(1, billing.seats_used ?? 1);
  const card = (plan: BillingPlan, test = false) => <article key={plan.plan} className={`flex min-w-0 flex-col rounded-lg border bg-card p-5 ${test ? "border-dashed" : ""} ${selected === plan.plan ? "border-azure ring-1 ring-azure" : "border-border"}`}>
    <h3 className="text-lg font-semibold">{plan.label}</h3>
    <p className="mt-2 text-sm">{test ? "A$1/month, no trial (only visible to you)" : planPriceLine(plan, interval, plans.annual_months_free ?? 2)}</p>
    {!test && <p className="mt-3 text-xs text-muted-foreground">{usersLabel(seats)} · {planTotalLine(plan, interval, seats)}{planInterval(plan, interval) !== interval ? " · yearly only" : ""}</p>}
    <Button type="button" size="sm" variant={selected === plan.plan ? "default" : "outline"} aria-pressed={selected === plan.plan} className="mt-4" onClick={() => onSelect(plan.plan)}>{selected === plan.plan ? <><Check /> Selected</> : `Select ${plan.label}`}</Button>
  </article>;
  return <div className="space-y-5">
    <p className="rounded-md border border-azure/30 bg-azure/5 px-4 py-3 text-sm">{trialMessage(billing.trial_available, plans.trial_days ?? 14)}</p>
    <div role="group" aria-label="Billing period" className="inline-flex rounded-md border border-border p-1">{(["month", "year"] as const).map(value => <Button key={value} type="button" size="sm" variant={interval === value ? "secondary" : "ghost"} aria-pressed={interval === value} onClick={() => onInterval(value)}>{value === "month" ? "Monthly" : "Yearly"}</Button>)}</div>
    <p className="text-sm text-muted-foreground">Staff seats: <span className="font-medium text-foreground">{usersLabel(seats)}</span>. Clients and trades are free and do not use seats.</p>
    {offered.length ? <div className="grid gap-4 md:grid-cols-3">{offered.map(plan => card(plan))}{offersTestPlan(billing.plans_offered) && card(TEST_PLAN, true)}</div> : <p className="text-sm text-muted-foreground">No plans are available for this company right now.</p>}
  </div>;
}

/** Plan cards from GET /billing/plans, then Stripe Checkout. Card details are only ever entered on Stripe's page. */
export function PlanPicker({ billing, onManage }: { billing: Billing; onManage: () => void }) {
  const [plans, setPlans] = useState<BillingPlans | null>(null);
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [selected, setSelected] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  useEffect(() => { createBillingApi(liveClient()).plans().then(setPlans, cause => setError(cause instanceof Error ? cause.message : "Plans could not be loaded.")); }, []);
  async function checkout() {
    if (!selected || busy || !plans) return;
    const plan = selected === "test" ? TEST_PLAN : plans.plans.find(item => item.plan === selected);
    if (!plan) return;
    setBusy(true); setError(null);
    try {
      const reply = await createBillingApi(liveClient()).checkout(plan.plan, planInterval(plan, interval));
      if (!reply?.url) throw new Error("The secure payment page could not be opened. Please try again.");
      window.location.assign(reply.url);
    } catch (cause) {
      setBusy(false);
      if (isApiErrorCode(cause, 409, "already_subscribed")) { setSubscribed(true); setError("Your company already has a subscription."); return; }
      const status = cause && typeof cause === "object" ? (cause as { status?: unknown }).status : undefined;
      setError(status === 403 ? "Only an Owner or Administrator can choose a plan." : status === 503 ? "Billing is not set up on the server yet." : cause instanceof Error && cause.message ? cause.message : "The secure payment page could not be opened. Please try again.");
    }
  }
  if (!plans) return error ? <p role="alert" className="text-sm text-destructive">{error}</p> : <CardGridSkeleton cards={3} label="Loading plans" className="grid gap-4 md:grid-cols-3" />;
  return <div className="space-y-5">
    <PlanChoices plans={plans} billing={billing} interval={interval} selected={selected} onInterval={setInterval} onSelect={setSelected} />
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {subscribed ? <Button onClick={onManage}>Manage billing</Button> : <Button disabled={!selected || busy} className="bg-azure text-azure-foreground hover:bg-azure/90" onClick={() => void checkout()}>{busy ? "Opening secure payment…" : "Continue to secure payment"} <ArrowRight /></Button>}
  </div>;
}
