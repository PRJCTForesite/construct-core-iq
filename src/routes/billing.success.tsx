import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { CircleCheck } from "lucide-react";
import { AccessLayout } from "@/components/access/AccessLayout";
import { refreshBilling } from "@/components/billing/useBilling";
import { Button } from "@/components/ui/button";
import { createBillingApi, waitForSubscription } from "@/lib/services/billing";
import { liveClient } from "@/lib/services/liveClient";
import { readLiveSession } from "@/lib/services/liveAuth";

export const Route = createFileRoute("/billing/success")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { session_id?: string } => (typeof search["session_id"] === "string" && search["session_id"] ? { session_id: search["session_id"].slice(0, 300) } : {}),
  head: () => ({ meta: [{ title: "You're all set — Foresite" }, { name: "description", content: "Your Foresite subscription is being confirmed." }, { property: "og:title", content: "You're all set — Foresite" }, { property: "og:description", content: "Your Foresite subscription is being confirmed." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: BillingSuccessPage,
});
function BillingSuccessPage() {
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "confirmed" | "pending">("checking");
  const check = useCallback(() => {
    setState("checking");
    const api = createBillingApi(liveClient());
    void waitForSubscription(() => api.get()).then(result => { setState(result.confirmed ? "confirmed" : "pending"); void refreshBilling(); });
  }, []);
  useEffect(() => { if (readLiveSession()) check(); else void navigate({ to: "/login", replace: true }); }, [check, navigate]);
  return <AccessLayout><section aria-labelledby="billing-success" className="mx-auto max-w-md rounded-lg border border-border bg-card p-8 text-center">
    <CircleCheck className="mx-auto size-10 text-azure" />
    <h1 id="billing-success" className="mt-4 text-2xl font-semibold">You're all set</h1>
    {state === "confirmed" ? <><p role="status" className="mt-3 text-sm text-muted-foreground">Your subscription is active.</p><Button asChild className="mt-6 bg-azure text-azure-foreground hover:bg-azure/90"><Link to="/app">Go to dashboard</Link></Button></>
      : state === "checking" ? <p role="status" className="mt-3 text-sm text-muted-foreground">Confirming your payment…</p>
      : <><p role="status" className="mt-3 text-sm text-muted-foreground">We're confirming your payment with Stripe. This can take a minute</p><Button variant="outline" className="mt-6" onClick={check}>Refresh</Button></>}
  </section></AccessLayout>;
}
