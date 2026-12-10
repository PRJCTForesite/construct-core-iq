import { ArrowDown, ArrowUp, Bell, CircleHelp, Plus, Search, Sparkles, Sun } from "lucide-react";
import type { ReactNode } from "react";
import mark from "@/assets/foresite-mark-transparent.png";
import { AppIcon } from "@/components/app/AppIcon";
import { AlertsTile, CashflowTile, HealthTile, KpiTile, PrioritiesTile } from "@/components/app/DashboardTiles";
import { APP_NAV, DASHBOARD_KPIS, DEMO_USER, HEALTH_SCORE, TODAY_LABEL } from "@/content/app";

/** Website-only replica of the signed-in dashboard, built from the app's own tiles and sample data. */
const pillar = (label: string) => HEALTH_SCORE.breakdown.find((i) => i.label.startsWith(label))?.value.split(" — ")[0];

function Group({ title, accent, score, children }: { title: string; accent: string; score?: string | undefined; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 bg-card/40 p-3 shadow-panel sm:p-4">
      <header className="mb-3 flex items-center gap-2.5">
        <span className={`h-6 w-1 rounded-full ${accent}`} aria-hidden />
        <h3 className="flex-1 text-base font-semibold text-foreground">{title}</h3>
        {score && <span className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-health-good">{score}</span>}
      </header>
      {children}
    </section>
  );
}

export function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function DashboardDemo() {
  return (
    <section id="live-demo" aria-label="Live Foresite dashboard with sample data" className="snap-section relative flex h-[calc(100svh-4rem)] min-h-[34rem] flex-col bg-linear-to-br from-azure/10 via-background to-construction/10 px-3 pb-14 pt-12 sm:px-6">
      <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to the top" className="absolute left-1/2 top-2 grid size-8 -translate-x-1/2 place-items-center rounded-full border border-border bg-card/80 text-muted-foreground shadow-sm backdrop-blur transition hover:text-azure">
        <ArrowUp className="size-4" />
      </button>

      <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 overflow-hidden rounded-2xl border border-border bg-background shadow-2xl">
        {/* Sidebar */}
        <aside className="glass-sidebar hidden w-16 shrink-0 flex-col items-center gap-2 border-r border-border py-3 sm:flex" aria-hidden>
          <img src={mark} alt="" className="mb-2 size-9" />
          {APP_NAV.slice(0, 11).map((item, i) => (
            <span key={item.to} className={`grid size-10 place-items-center rounded-xl ${i === 0 ? "bg-azure text-azure-foreground" : "text-muted-foreground"}`}>
              <AppIcon name={item.icon} className="size-5" />
            </span>
          ))}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top bar */}
          <div className="flex items-center gap-3 border-b border-border bg-card/70 px-4 py-2.5" aria-hidden>
            <p className="shrink-0 text-sm font-semibold text-foreground">Dashboard <span className="hidden font-normal text-muted-foreground md:inline">/ Command Center</span></p>
            <div className="hidden min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground md:flex"><Search className="size-4" />Search projects, tasks, documents…</div>
            <div className="ml-auto flex items-center gap-2 text-muted-foreground">
              <Sun className="hidden size-4 sm:block" /><CircleHelp className="hidden size-4 sm:block" /><Bell className="size-4" />
              <span className="flex items-center gap-1 rounded-lg bg-azure px-2.5 py-1.5 text-xs font-semibold text-azure-foreground"><Plus className="size-3.5" />Quick Add</span>
              <span className="hidden items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground sm:flex"><Sparkles className="size-3.5 text-azure" />AI</span>
              <span className="grid size-8 place-items-center rounded-full bg-azure/15 text-xs font-semibold text-azure">JH</span>
            </div>
          </div>

          {/* Content scrolls inside the frame */}
          <div className="app-canvas min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            <div>
              <p className="text-xs text-foreground">Prototype · Sample records</p>
              <p className="mt-1 text-2xl font-bold text-foreground sm:text-3xl">Good morning, {DEMO_USER.firstName}.</p>
              <p className="text-sm text-muted-foreground">{TODAY_LABEL} · Sample workspace</p>
            </div>
            <Group title="Business health" accent="bg-primary">
              <div className="grid gap-3 lg:grid-cols-2"><AlertsTile size="medium" /><HealthTile size="medium" /></div>
            </Group>
            <Group title="Financials" accent="bg-health-good" score={pillar("Financial")}>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {DASHBOARD_KPIS.map((kpi) => <KpiTile key={kpi.label} kpi={kpi} size="small" />)}
              </div>
              <div className="mt-3"><CashflowTile size="medium" /></div>
            </Group>
            <Group title="Schedule & communication" accent="bg-azure" score={pillar("Schedule")}>
              <PrioritiesTile size="medium" />
            </Group>
          </div>
        </div>
      </div>

      <button type="button" onClick={() => scrollToId("why-foresite")} className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-card/80 px-4 py-1.5 text-sm font-semibold text-foreground shadow-sm backdrop-blur transition hover:text-azure">
        Why Foresite? <ArrowDown className="size-4" />
      </button>
    </section>
  );
}
