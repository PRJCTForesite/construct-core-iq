import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { projectRecordId } from "@/lib/api/serializers";
import { isCompanyAdmin, readLiveSession } from "@/lib/services/liveAuth";
import { API_NOTICE_EVENT, type ApiNotice } from "@/lib/services/liveClient";

export const SUBSCRIPTION_INACTIVE = "Your company's subscription isn't active. You can still view everything.";
/** The words and buttons for each notice; admins get the way to fix it, everyone else is told who can. */
export function noticeContent(notice: ApiNotice, admin: boolean): { title: string; message: string; note: string | null; buttons: ("choose-plan" | "manage" | "see-plans")[]; manageLabel: string } {
  if (notice.code === "subscription_required") return { title: "Subscription needed to make changes", message: SUBSCRIPTION_INACTIVE, note: admin ? null : "Ask your company's Owner or Administrator to update billing", buttons: admin ? ["choose-plan"] : [], manageLabel: "" };
  const people = notice.kind === "client" ? "clients" : "trades";
  return { title: `All ${notice.kind} places are in use`, message: notice.message, note: null, buttons: admin ? ["manage", "see-plans"] : ["manage"], manageLabel: `Manage ${people}` };
}

/** Listens for 402 subscription_required and 409 guest_limit from any request and shows a calm card, never a toast. */
export function LiveNotices() {
  const navigate = useNavigate();
  const [notice, setNotice] = useState<ApiNotice | null>(null);
  useEffect(() => {
    const show = (event: Event) => setNotice((event as CustomEvent<ApiNotice>).detail);
    window.addEventListener(API_NOTICE_EVENT, show);
    return () => window.removeEventListener(API_NOTICE_EVENT, show);
  }, []);
  if (!notice) return null;
  const content = noticeContent(notice, isCompanyAdmin(readLiveSession()));
  const close = () => setNotice(null);
  const manage = () => { close(); if (notice.code === "guest_limit" && notice.projectId) void navigate({ to: "/app/projects/$projectId", params: { projectId: projectRecordId(notice.projectId) }, hash: "project-team" }); else void navigate({ to: "/app/projects" }); };
  return <Dialog open onOpenChange={open => { if (!open) close(); }}><DialogContent>
    <DialogHeader><DialogTitle>{content.title}</DialogTitle><DialogDescription>{content.message}</DialogDescription></DialogHeader>
    {content.note && <p className="text-sm text-muted-foreground">{content.note}</p>}
    <DialogFooter>
      {content.buttons.includes("manage") && <Button variant="outline" onClick={manage}>{content.manageLabel}</Button>}
      {content.buttons.includes("see-plans") && <Button onClick={() => { close(); void navigate({ to: "/billing" }); }}>See plans</Button>}
      {content.buttons.includes("choose-plan") && <Button onClick={() => { close(); void navigate({ to: "/billing" }); }}>Choose a plan</Button>}
      {content.buttons.length === 0 && <Button variant="outline" onClick={close}>OK</Button>}
    </DialogFooter>
  </DialogContent></Dialog>;
}
