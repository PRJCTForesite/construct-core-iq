import { useEffect, useRef, useState } from "react";
import { AppScreen, SCREEN_ICONS, type ScreenId } from "./AppScreens";

const CHAPTERS: { id: ScreenId; eyebrow: string; title: string; body: string; tip: string }[] = [
  { id: "dashboard", eyebrow: "Dashboard", title: "Know how the business is going at a glance.", body: "One health score built from your financials, schedule and defects.", tip: "Drag and resize widgets to make it yours." },
  { id: "projects", eyebrow: "Projects", title: "Progress you can trust.", body: "Weighted task progress shows how far each job really is.", tip: "Click a project to see every task behind its percentage." },
  { id: "tasks", eyebrow: "Tasks", title: "Assign it. Track it. Sign it off.", body: "Trades, supervisors and managers all see the same list.", tip: "Click New task to assign work to your team." },
  { id: "calendar", eyebrow: "Calendar", title: "No more double bookings.", body: "Clash warnings, weather notes and call buttons on every item.", tip: "Drag an item to another day to reschedule it." },
  { id: "portals", eyebrow: "Portals", title: "One login. Three portals.", body: "Clients and trades see only what's meant for them.", tip: "Share a document and choose who can see it." },
  { id: "apps", eyebrow: "Connected apps", title: "Keep the tools you already know.", body: "Xero, Outlook, Gmail and more, brought together in one place.", tip: "Coming soon: connect your own accounts in Settings." },
];

export function ScrollDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const el = ref.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const span = el.offsetHeight - window.innerHeight;
      const p = Math.min(Math.max(-rect.top / Math.max(span, 1), 0), 0.999);
      setActive(Math.floor(p * CHAPTERS.length));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  const ch = CHAPTERS[active] ?? CHAPTERS[0]!;
  const Icon = SCREEN_ICONS[ch.id];

  return (
    <section id="live-demo" aria-label="Foresite app walkthrough" ref={ref} className="snap-demo relative bg-background" style={{ height: `${CHAPTERS.length * 100}vh` }}>
      {CHAPTERS.map((c, i) => <div key={c.id} aria-hidden className="demo-snap absolute left-0 h-px w-px" style={{ top: `${i * 100}vh` }} />)}
      <div className="sticky top-0 flex h-screen items-center overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-linear-to-br from-azure/10 via-transparent to-construction/10" />
        <div className="container-page relative grid w-full items-center gap-8 lg:grid-cols-[0.9fr_1.1fr]">
          <div key={ch.id} className="demo-fade text-center lg:text-left">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-azure"><Icon className="size-4" />{ch.eyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">{ch.title}</h2>
            <p className="mx-auto mt-4 max-w-md text-base text-secondary-foreground sm:text-lg lg:mx-0">{ch.body}</p>
            <ol className="mt-6 flex justify-center gap-1.5 lg:justify-start" aria-label="Walkthrough progress">
              {CHAPTERS.map((c, i) => <li key={c.id} aria-current={i === active ? "step" : undefined} className={`h-1.5 rounded-full transition-all duration-300 ${i === active ? "w-8 bg-azure" : "w-3 bg-border"}`} />)}
            </ol>
          </div>
          <div className="relative mx-auto w-full max-w-xl">
            <div className="rounded-2xl border border-border bg-card/70 p-2 shadow-2xl backdrop-blur">
              <div className="aspect-[4/3] overflow-hidden rounded-xl bg-surface p-3 sm:p-4">
                <div key={ch.id} className="demo-fade h-full"><AppScreen id={ch.id} /></div>
              </div>
            </div>
            <div key={`tip-${ch.id}`} className="demo-fade absolute -bottom-5 left-4 right-4 rounded-xl bg-primary px-4 py-3 text-sm text-primary-foreground shadow-xl sm:left-auto sm:right-[-1rem] sm:max-w-xs">
              <span className="mr-1 font-semibold text-construction">Tip</span>{ch.tip}
            </div>
          </div>
        </div>
        <p className="absolute bottom-4 left-0 right-0 text-center text-xs text-muted-foreground">Sample data shown for illustration</p>
      </div>
    </section>
  );
}
