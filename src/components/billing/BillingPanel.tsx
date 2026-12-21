import { PanelSkeleton } from "@/components/app/PageSkeleton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Pill } from "@/components/app/primitives";
import { createBillingApi, hasSubscription, statusBadge, statusLine, type Billing } from "@/lib/services/billing";
import { liveClient } from "@/lib/services/liveClient";
import { PlanPicker } from "./PlanPicker";
import { useBilling } from "./useBilling";

const PLAN_NAMES: Record<string, string> = { starter: "Starter", professional: "Professional", enterprise: "Enterprise", participant_pro: "Participant Pro", test: "Test plan" };
/** Opens Stripe's own portal (change card, switch plan, invoices, cancel). */
export async function openBillingPortal(): Promise<string | null> {
  try {
    const reply = await createBillingApi(liveClient()).portal();
    if (!reply?.url) return "Billing could not be opened. Please try again.";
    window.location.assign(reply.url);
    return null;
  } catch (cause) { return cause instanceof Error && cause.message ? cause.message : "Billing could not be opened. Please try again."; }
}

/** The plan summary: name, period, status, staff seats and the date that matters next. */
export function BillingSummary({ billing }: { billing: Billing }) {
  const badge = statusBadge(billing.status);
  const line = statusLine(billing);
  return <div className="rounded-lg border border-border bg-card p-5">
    <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{PLAN_NAMES[billing.plan ?? ""] ?? billing.plan ?? "No plan"}</h2>{billing.interval && <span className="text-sm text-muted-foreground">{billing.interval === "year" ? "Yearly" : "Monthly"}</span>}<Pill tone={badge.tone}>{badge.label}</Pill></div>
    {line && <p className="mt-2 text-sm">{line}</p>}
    <p className="mt-3 text-sm">Staff seats: <span className="font-medium">{billing.seats_billed ?? billing.seats_used ?? 0} billed</span>{billing.seats_used != null && billing.seats_billed != null && billing.seats_used !== billing.seats_billed ? ` · ${billing.seats_used} in use` : ""}</p>
    <p className="mt-1 text-xs text-muted-foreground">Clients and trades are free and do not use seats.</p>
  </div>;
}

/** Settings > Billing: the summary, then Manage billing or the plan picker for admins; read-only for everyone else. */
export function BillingPanel() {
  const { billing, error, loading } = useBilling();
  const [portalError, setPortalError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const manage = () => { setOpening(true); setPortalError(null); void openBillingPortal().then(problem => { if (problem) { setPortalError(problem); setOpening(false); } }); };
  if (loading) return <PanelSkeleton lines={5} label="Loading billing" />;
  if (!billing) return <p role="alert" className="text-sm text-destructive">{error ?? "Billing could not be loaded."}</p>;
  const subscribed = hasSubscription(billing);
  return <div className="space-y-5">
    {subscribed && <BillingSummary billing={billing} />}
    {!billing.can_manage ? <p className="text-sm text-muted-foreground">{subscribed ? "" : "Your company doesn't have a subscription yet. "}Ask an Owner or Administrator to change billing.</p>
      : subscribed ? <Button disabled={opening} onClick={manage}>{opening ? "Opening…" : "Manage billing"}</Button>
      : <><h2 className="text-lg font-semibold">Choose your plan</h2><PlanPicker billing={billing} onManage={manage} /></>}
    {portalError && <p role="alert" className="text-sm text-destructive">{portalError}</p>}
    <p className="text-xs text-muted-foreground">Prices exclude GST. Tax invoices are emailed by Stripe.</p>
  </div>;
}
