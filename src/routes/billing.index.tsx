import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AccessLayout } from "@/components/access/AccessLayout";
import { BillingPanel } from "@/components/billing/BillingPanel";
import { Button } from "@/components/ui/button";
import { readLiveSession } from "@/lib/services/liveAuth";

export const Route = createFileRoute("/billing/")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { checkout?: "cancelled" } => (search["checkout"] === "cancelled" ? { checkout: "cancelled" } : {}),
  head: () => ({ meta: [{ title: "Billing — Foresite" }, { name: "description", content: "Your Foresite plan, staff seats and billing." }, { property: "og:title", content: "Billing — Foresite" }, { property: "og:description", content: "Your Foresite plan, staff seats and billing." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: BillingPage,
});
function BillingPage() {
  const { checkout } = Route.useSearch();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  useEffect(() => { if (readLiveSession()) setReady(true); else void navigate({ to: "/login", replace: true }); }, [navigate]);
  return <AccessLayout><div className="mx-auto max-w-4xl">
    <Button asChild variant="ghost" size="sm"><Link to="/app"><ArrowLeft /> Go to dashboard</Link></Button>
    <h1 className="mt-4 text-3xl font-semibold">Billing</h1>
    {checkout === "cancelled" && <p role="status" className="mt-4 rounded-md border border-border bg-card px-4 py-3 text-sm">Payment wasn't completed, so nothing has been charged. You can choose a plan whenever you're ready.</p>}
    <div className="mt-6">{ready && <BillingPanel />}</div>
  </div></AccessLayout>;
}
