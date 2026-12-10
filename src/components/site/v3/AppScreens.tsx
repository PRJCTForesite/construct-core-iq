import { Activity, CalendarDays, Check, ClipboardList, FolderKanban, HardHat, Link2, Users } from "lucide-react";

/** Illustrative sample screens of the Foresite app, used only on the public website. */
export type ScreenId = "dashboard" | "projects" | "tasks" | "calendar" | "portals" | "apps";

function Bar({ value, tone = "bg-azure" }: { value: number; tone?: string }) {
  return <div className="h-1.5 w-full rounded-full bg-muted"><div className={`h-full rounded-full ${tone}`} style={{ width: `${value}%` }} /></div>;
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-xl border border-border bg-card/80 p-3 shadow-sm backdrop-blur ${className}`}>{children}</div>;
}

export function AppScreen({ id, compact = false }: { id: ScreenId; compact?: boolean }) {
  const t = compact ? "text-[9px]" : "text-[11px]";
  switch (id) {
    case "dashboard":
      return (
        <div className={`grid h-full grid-cols-3 gap-2 ${t}`}>
          <Card className="col-span-3 flex items-center gap-3 bg-linear-to-r from-azure/15 to-construction/10">
            <div className="grid size-12 shrink-0 place-items-center rounded-full border-4 border-azure text-sm font-bold text-foreground">84</div>
            <div className="min-w-0"><p className="font-semibold text-foreground">Business health</p><p className="text-muted-foreground">2 risks need attention today</p></div>
          </Card>
          {[["Financial", 91, "bg-health-good"], ["Schedule", 82, "bg-azure"], ["Defects", 68, "bg-construction"]].map(([l, v, c]) => (
            <Card key={l as string}><p className="text-muted-foreground">{l}</p><p className="my-1 text-base font-bold text-foreground">{v}%</p><Bar value={v as number} tone={c as string} /></Card>
          ))}
          {!compact && <Card className="col-span-3"><p className="mb-1 font-semibold text-foreground">Today's priorities</p>{["Approve kitchen selection", "Roofing delivery 7am", "Sign off frame stage"].map((p) => <p key={p} className="flex items-center gap-1.5 py-0.5 text-muted-foreground"><span className="size-1.5 rounded-full bg-construction" />{p}</p>)}</Card>}
        </div>
      );
    case "projects":
      return (
        <div className={`space-y-2 ${t}`}>
          {[["Harbour View Residence", 72], ["Elm St Townhouses", 45], ["Brighton Extension", 91]].slice(0, compact ? 2 : 3).map(([n, v]) => (
            <Card key={n as string}><div className="mb-1.5 flex justify-between gap-2"><span className="truncate font-semibold text-foreground">{n}</span><span className="text-azure">{v}%</span></div><Bar value={v as number} /></Card>
          ))}
        </div>
      );
    case "tasks":
      return (
        <div className={`space-y-1.5 ${t}`}>
          {[["Install roof sheeting", "Trade", false], ["Frame inspection", "Supervisor", true], ["Order tiles", "Project Manager", false], ["Waterproofing", "Trade", true]].slice(0, compact ? 3 : 4).map(([n, r, d]) => (
            <Card key={n as string} className="flex items-center gap-2 py-2">
              <span className={`grid size-4 shrink-0 place-items-center rounded ${d ? "bg-health-good text-primary-foreground" : "border border-border"}`}>{d && <Check className="size-3" />}</span>
              <span className="min-w-0 flex-1 truncate text-foreground">{n}</span>{!compact && <span className="shrink-0 text-muted-foreground">{r}</span>}
            </Card>
          ))}
        </div>
      );
    case "calendar":
      return (
        <div className={`grid gap-2 ${t}`}>
          <Card><p className="mb-1 font-semibold text-foreground">Up next</p>
            {[["09:00", "Client progress call", "var(--cal-call)"], ["11:30", "Frame inspection", "var(--cal-inspection)"], ["14:00", "Concrete pour · rain likely", "var(--cal-delivery)"]].map(([tm, n, c]) => (
              <p key={n} className="flex items-center gap-2 py-0.5"><span className="h-3 w-1 rounded-full" style={{ background: c }} /><span className="text-muted-foreground">{tm}</span><span className="truncate text-foreground">{n}</span></p>
            ))}
          </Card>
          {!compact && <Card className="border-construction/40 text-construction">Clash: James Hartley booked twice at 09:00</Card>}
        </div>
      );
    case "portals":
      return (
        <div className={`grid grid-cols-3 gap-2 ${t}`}>
          {[[Users, "Builder"], [ClipboardList, "Client"], [HardHat, "Trade"]].map(([I, l]) => {
            const Icon = I as typeof Users;
            return <Card key={l as string} className="text-center"><Icon className="mx-auto mb-1 size-5 text-azure" /><p className="font-semibold text-foreground">{l as string}</p><p className="text-muted-foreground">portal</p></Card>;
          })}
          <Card className="col-span-3"><p className="text-foreground">Clients see approvals and shared documents only, never your costs.</p></Card>
        </div>
      );
    case "apps":
      return (
        <div className={`grid grid-cols-3 gap-2 ${t}`}>
          {["Xero", "Outlook", "Gmail", "MYOB", "SharePoint", "OneDrive"].slice(0, compact ? 3 : 6).map((a) => (
            <Card key={a} className="text-center"><Link2 className="mx-auto mb-1 size-4 text-azure" /><p className="text-foreground">{a}</p></Card>
          ))}
        </div>
      );
  }
}

export const SCREEN_ICONS = { dashboard: Activity, projects: FolderKanban, tasks: ClipboardList, calendar: CalendarDays, portals: Users, apps: Link2 } as const;
