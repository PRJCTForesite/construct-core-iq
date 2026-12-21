import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { billingBanner, type BillingBanner } from "@/lib/services/billing";
import { openBillingPortal } from "./BillingPanel";
import { useBilling } from "./useBilling";

const TONES: Record<BillingBanner["tone"], string> = {
  red: "border-destructive/40 bg-destructive/10",
  warning: "border-construction/50 bg-construction/10",
  info: "border-azure/30 bg-azure/5",
};
const DISMISSED_KEY = "foresite.billing-banner-dismissed";
/** One banner at a time across the app. The red view-only banner can't be dismissed. */
export function BillingBannerView({ banner, onDismiss, onPortal }: { banner: BillingBanner; onDismiss?: (() => void) | undefined; onPortal?: (() => void) | undefined }) {
  return <div role={banner.tone === "red" ? "alert" : "status"} className={`mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border px-4 py-2.5 text-sm text-foreground ${TONES[banner.tone]}`}>
    <span className="min-w-0 flex-1">{banner.text}</span>
    {banner.action && (banner.action.to === "portal"
      ? <Button type="button" size="sm" variant="outline" onClick={onPortal}>{banner.action.label}</Button>
      : <Button asChild size="sm" variant="outline"><Link to="/billing">{banner.action.label}</Link></Button>)}
    {banner.dismissible && <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Dismiss" onClick={onDismiss}><X /></Button>}
  </div>;
}
export function BillingBanners({ enabled }: { enabled: boolean }) {
  const { billing } = useBilling(enabled);
  const [dismissed, setDismissed] = useState<string | null>(() => { try { return typeof window === "undefined" ? null : window.sessionStorage.getItem(DISMISSED_KEY); } catch { return null; } });
  const banner = enabled ? billingBanner(billing) : null;
  if (!banner || (banner.dismissible && dismissed === banner.id)) return null;
  return <BillingBannerView banner={banner} onPortal={() => void openBillingPortal()} onDismiss={() => { setDismissed(banner.id); try { window.sessionStorage.setItem(DISMISSED_KEY, banner.id); } catch { /* session only */ } }} />;
}
