import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { showParticipantNudge } from "@/lib/services/billing";
import { useBilling } from "./useBilling";

const KEY = "foresite.participant-nudge-shown";
/** One small dashboard card for free clients and trades, at most once a week. Nothing is hidden or locked without it. */
export function ParticipantNudge({ outside }: { outside: boolean }) {
  const { billing } = useBilling(outside);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (visible) return;
    let lastShown: number | null = null;
    try { const stored = Number(window.localStorage.getItem(KEY)); lastShown = Number.isFinite(stored) && stored > 0 ? stored : null; } catch { lastShown = null; }
    if (!showParticipantNudge({ outside, billing, lastShown, now: Date.now() })) return;
    try { window.localStorage.setItem(KEY, String(Date.now())); } catch { /* shown this visit only */ }
    setVisible(true);
  }, [outside, billing, visible]);
  if (!visible) return null;
  return <aside aria-label="Participant Pro" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border bg-card px-4 py-3 text-sm">
    <p className="min-w-0 flex-1"><span className="font-medium">Want your own Foresite account?</span> Get tools for your own work across every builder you work with. It also frees up a place on your builder's project.</p>
    <Button asChild size="sm" variant="outline"><Link to="/billing">See Participant Pro</Link></Button>
    <Button type="button" size="icon" variant="ghost" className="size-7" aria-label="Dismiss" onClick={() => setVisible(false)}><X /></Button>
  </aside>;
}
