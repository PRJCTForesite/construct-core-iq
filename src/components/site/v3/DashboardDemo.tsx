import { ArrowDown, ArrowUp, Bell, CircleHelp, MousePointerClick, Plus, Search, Sparkles, Sun } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
}

export function DashboardDemo() {
  const [active, setActive] = useState(false);
  const [inView, setInView] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.35)),
      { threshold: [0, 0.35, 0.7] },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!active || !section) return;
    let previousBottom = section.getBoundingClientRect().bottom;
    let previousY = window.scrollY;
    let exiting = false;
    const onScroll = () => {
      const bottom = section.getBoundingClientRect().bottom;
      const y = window.scrollY;
      const exitLine = window.innerHeight + 24;
      const crossedExit = previousBottom > exitLine && bottom <= exitLine && y > previousY;
      previousBottom = bottom;
      previousY = y;
      if (crossedExit && !exiting) {
        exiting = true;
        scrollToId("why-foresite");
        window.setTimeout(() => { exiting = false; }, 800);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [active]);

  const activate = () => {
    setActive(true);
    window.requestAnimationFrame(() => {
      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      sectionRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
      contentRef.current?.focus({ preventScroll: true });
    });
  };

  return (
    <section
      ref={sectionRef}
      id="live-demo"
      aria-label="Optional interactive Foresite dashboard with sample data"
      data-demo-active={active ? "true" : "false"}
      className="snap-section relative min-h-[30rem] bg-background"
      style={{ height: active ? "165svh" : "calc(100svh - 4rem)" }}
    >
      <div className="sticky top-16 flex h-[calc(100svh-4rem)] min-h-[30rem] flex-col overflow-hidden bg-background">
        <div className="relative flex min-h-0 w-full flex-1 overflow-hidden">
          <div className="flex min-h-0 w-full flex-1" inert={!active}>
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
              <div className="flex items-center gap-3 border-b border-border bg-card/70 px-4 py-2.5">
                <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} aria-label="Back to the top" className="grid size-8 shrink-0 place-items-center rounded-full border border-border bg-background text-muted-foreground transition hover:text-azure"><ArrowUp className="size-4" /></button>
                <p className="shrink-0 text-sm font-semibold text-foreground">Dashboard <span className="hidden font-normal text-muted-foreground md:inline">/ Command Center</span></p>
                <div className="hidden min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-sm text-muted-foreground md:flex"><Search className="size-4" />Search projects, tasks, documents…</div>
                <div className="ml-auto flex items-center gap-2 text-muted-foreground">
                  <Sun className="hidden size-4 sm:block" /><CircleHelp className="hidden size-4 sm:block" /><Bell className="size-4" />
                  <span className="flex items-center gap-1 rounded-lg bg-azure px-2.5 py-1.5 text-xs font-semibold text-azure-foreground"><Plus className="size-3.5" />Quick Add</span>
                  <span className="hidden items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground sm:flex"><Sparkles className="size-3.5 text-azure" />AI</span>
                  <span className="grid size-8 place-items-center rounded-full bg-azure/15 text-xs font-semibold text-azure">JH</span>
                </div>
              </div>

              {/* The dashboard scrolls first; continued page scrolling releases the sticky demo. */}
              <div
                ref={contentRef}
                tabIndex={-1}
                role="region"
                aria-label="Interactive sample dashboard"
                data-demo-scroll
                className={`app-canvas min-h-0 flex-1 space-y-4 p-4 outline-none sm:p-6 ${active ? "overflow-y-auto" : "overflow-hidden"}`}
              >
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

          {!active && inView && (
            <button
              type="button"
              onClick={activate}
              aria-label="Click to try the interactive app demo"
              className="absolute inset-x-0 bottom-0 top-0 z-20 grid place-items-center bg-primary/35 p-6 text-center backdrop-blur-[3px]"
            >
              <span className="demo-fade flex max-w-sm flex-col items-center rounded-3xl border border-border bg-card/95 px-7 py-6 text-foreground shadow-2xl">
                <span className="mb-4 grid size-12 place-items-center rounded-2xl bg-azure text-azure-foreground"><MousePointerClick className="size-6" /></span>
                <span className="text-xl font-bold">Click to try the app demo</span>
                <span className="mt-2 text-sm leading-relaxed text-muted-foreground">Explore the sample workspace. Scroll down to leave the demo and continue to Why Foresite.</span>
                <span className="mt-4 rounded-full bg-azure/10 px-3 py-1 text-xs font-semibold text-azure">Optional · No sign-in needed</span>
              </span>
            </button>
          )}
        </div>

        <button type="button" onClick={() => scrollToId("why-foresite")} className="z-30 flex shrink-0 items-center justify-center gap-1.5 border-t border-border bg-card/80 py-2 text-sm font-semibold text-foreground transition hover:text-azure">
          Why Foresite? <ArrowDown className="size-4" />
        </button>
      </div>
    </section>
  );
}
