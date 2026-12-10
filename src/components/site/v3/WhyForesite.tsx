import type { ReactNode } from "react";
import { AlertsTile, CashflowTile, HealthTile, KpiTile, PrioritiesTile, QuickActionsTile } from "@/components/app/DashboardTiles";
import { DASHBOARD_KPIS } from "@/content/app";
import { AppScreen } from "./AppScreens";

type Problem = { value: string; label: string; source: string; href: string; solution: string; snippet: ReactNode };

const PROBLEMS: Problem[] = [
  { value: "32%", label: "of builders spend more than 10 hours a week on paperwork and admin", source: "HIA 2026", href: "https://hia.com.au/our-industry/advocacy/small-business-conditions-survey",
    solution: "Foresite turns the admin pile into one prioritised list, with quick actions for the jobs you do every day.",
    snippet: <div className="grid gap-3 md:grid-cols-2"><PrioritiesTile size="medium" /><QuickActionsTile size="medium" /></div> },
  { value: "21.5%", label: "of Australian respondents cited subcontractor delays as their primary concern", source: "SORCI 2025 · p. 57", href: "https://publicsharedfiles.s3.ap-southeast-2.amazonaws.com/APB+SORCI+Report+2025+(White).pdf#page=57",
    solution: "Assign trades, track sign off and catch double bookings before they cost you a day on site.",
    snippet: <div className="grid gap-3 md:grid-cols-2"><div className="rounded-xl border border-border bg-card p-4 shadow-panel"><AppScreen id="tasks" /></div><div className="rounded-xl border border-border bg-card p-4 shadow-panel"><AppScreen id="calendar" /></div></div> },
  { value: "87%", label: "of Australian builders surveyed use fixed-price contracts (87.4% in the report)", source: "SORCI 2025 · p. 9", href: "https://publicsharedfiles.s3.ap-southeast-2.amazonaws.com/APB+SORCI+Report+2025+(White).pdf#page=9",
    solution: "On a fixed price, every unsigned variation is lost margin. Foresite keeps cashflow, invoices and variations in view.",
    snippet: <div className="grid gap-3"><div className="grid grid-cols-2 gap-3">{DASHBOARD_KPIS.filter((k) => /Invoice|Cashflow/.test(k.label)).map((k) => <KpiTile key={k.label} kpi={k} size="small" />)}</div><CashflowTile size="medium" /></div> },
  { value: "3,472", label: "construction businesses became insolvent in 2025–26", source: "ASIC · FY2025–26", href: "https://theconversation.com/australia-has-a-housing-shortage-so-why-are-bathla-and-other-home-builders-collapsing-291029",
    solution: "A live business health score and early alerts show trouble weeks before it reaches your bank account.",
    snippet: <div className="grid gap-3 lg:grid-cols-2"><HealthTile size="medium" /><AlertsTile size="medium" /></div> },
];

export function WhyForesite() {
  return (
    <div id="why-foresite">
      {PROBLEMS.map((p, i) => (
        <section key={p.value} aria-label={`Problem ${i + 1}: ${p.label}`} className="snap-section relative flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-primary py-12 text-primary-foreground">
          <div aria-hidden className="pointer-events-none absolute -right-40 top-0 size-[36rem] rounded-full bg-azure/20 blur-3xl" />
          <div className="container-page relative grid items-center gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-12">
            <div>
              {i === 0 && <p className="mb-4 text-sm font-semibold text-construction">Why Foresite?</p>}
              <p className="text-5xl font-bold tracking-tight text-construction sm:text-6xl">{p.value}</p>
              <p className="mt-3 text-lg leading-snug text-primary-foreground/85">{p.label}</p>
              <a href={p.href} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs text-primary-foreground/55 hover:underline">{p.source}</a>
              <p className="mt-6 border-l-2 border-azure pl-4 text-base font-medium leading-relaxed sm:text-lg">{p.solution}</p>
            </div>
            <div className="app-canvas rounded-2xl bg-background p-3 text-foreground shadow-2xl ring-1 ring-primary-foreground/10 sm:p-4">{p.snippet}</div>
          </div>
        </section>
      ))}
    </div>
  );
}
