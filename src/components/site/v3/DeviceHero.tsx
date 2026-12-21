import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import dashboardDesktop from "@/assets/homepage-dashboard-desktop.png";
import dashboardMobile from "@/assets/homepage-dashboard-mobile.png";

export function DeviceHero() {
  return (
    <section className="snap-section relative overflow-hidden bg-linear-to-b from-surface to-background">
      <div aria-hidden className="pointer-events-none absolute -right-32 top-10 size-[34rem] rounded-full bg-azure/15 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -left-24 bottom-0 size-80 rounded-full bg-construction/10 blur-3xl" />
      <div className="container-page relative grid items-center gap-10 py-14 md:py-20 lg:grid-cols-[1fr_1.15fr]">
        <div className="text-center lg:text-left">
          <p className="text-sm font-semibold tracking-wide text-azure">Foresite · Combined Construction Systems</p>
          <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight text-foreground sm:text-6xl lg:text-7xl">
            Every site.<br /><span className="text-azure">One system.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-secondary-foreground sm:text-lg lg:mx-0">
            Projects, trades, clients, defects and financials together, so you can cut delays and protect your profit.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3 lg:justify-start">
            <Button asChild size="lg" className="rounded-full bg-azure px-7 text-azure-foreground hover:bg-azure/90">
              <Link to="/contact">Apply for beta <ArrowRight /></Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-7">
              <a href="#live-demo">See it in action <ArrowDown /></a>
            </Button>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-2xl pb-10">
          {/* Current application screens, captured from the sample workspace. */}
          <div className="overflow-hidden rounded-t-2xl border-[10px] border-b-0 border-foreground/90 bg-background shadow-2xl">
            <div className="flex items-center gap-1.5 border-b border-border bg-card px-3 py-2">
              <span className="size-2 rounded-full bg-construction" /><span className="size-2 rounded-full bg-muted-foreground/40" /><span className="size-2 rounded-full bg-muted-foreground/40" />
              <span className="ml-2 text-[10px] text-muted-foreground">Foresite dashboard · Sample workspace</span>
            </div>
            <div className="aspect-[16/10] bg-surface">
              <img src={dashboardDesktop} alt="The current Foresite dashboard showing business health, critical alerts and financials" width={1440} height={900} className="size-full object-cover object-top" />
            </div>
          </div>
          <div className="mx-[-6%] h-3 rounded-b-xl bg-foreground/80" />
          <div className="absolute -bottom-2 right-0 w-[30%] min-w-28 rounded-[1.6rem] border-[6px] border-foreground/90 bg-surface p-2 shadow-2xl sm:-right-6">
            <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-foreground/80" />
            <div className="aspect-[390/844] overflow-hidden rounded-[1rem] bg-background">
              <img src={dashboardMobile} alt="The current Foresite mobile dashboard with business health and alerts" width={390} height={844} className="size-full object-cover object-top" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
