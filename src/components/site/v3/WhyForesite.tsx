import { PROJECT_ROWS } from "@/content/app";

export const INDUSTRY_STATS = [
  { value: "32%", label: "of builders spend more than 10 hours a week on paperwork and admin", source: "HIA 2026", href: "https://hia.com.au/our-industry/advocacy/small-business-conditions-survey" },
  { value: "21.5%", label: "of Australian respondents cited subcontractor delays as their primary concern", source: "SORCI 2025 · p. 57", href: "https://publicsharedfiles.s3.ap-southeast-2.amazonaws.com/APB+SORCI+Report+2025+(White).pdf#page=57" },
  { value: "87%", label: "of Australian builders surveyed use fixed-price contracts (87.4% in the report)", source: "SORCI 2025 · p. 9", href: "https://publicsharedfiles.s3.ap-southeast-2.amazonaws.com/APB+SORCI+Report+2025+(White).pdf#page=9" },
  { value: "3,472", label: "construction businesses became insolvent in 2025–26", source: "ASIC · FY2025–26", href: "https://theconversation.com/australia-has-a-housing-shortage-so-why-are-bathla-and-other-home-builders-collapsing-291029" },
];

export function WhyForesite() {
  return (
    <section id="why-foresite" aria-labelledby="why-title" className="snap-section relative isolate flex min-h-[calc(100svh-4rem)] items-center overflow-hidden bg-primary py-16 text-primary-foreground">
      {/* Project overview as a muted backdrop */}
      <div aria-hidden className="absolute inset-0 -z-10 scale-105 p-6 opacity-40 blur-[1px]">
        <div className="mx-auto grid max-w-6xl gap-3">
          {[...PROJECT_ROWS, ...PROJECT_ROWS].map((row, i) => (
            <div key={`${row.id}-${i}`} className="grid grid-cols-[1.5fr_1fr_2fr_1fr] items-center gap-4 rounded-xl bg-card/90 px-5 py-4 text-sm text-foreground">
              <span className="font-semibold">{row.name}</span><span>{row.status}</span>
              <span className="h-2 rounded-full bg-muted"><span className="block h-full rounded-full bg-azure" style={{ width: `${row.progress}%` }} /></span>
              <span>{row.budget}</span>
            </div>
          ))}
        </div>
      </div>
      <div aria-hidden className="absolute inset-0 -z-10 bg-linear-to-b from-primary/90 via-primary/80 to-primary/95" />

      <div className="container-page">
        <p className="text-center text-sm font-semibold text-construction">Why Foresite?</p>
        <h2 id="why-title" className="mx-auto mt-3 max-w-3xl text-center text-3xl font-bold leading-tight tracking-tight sm:text-5xl">The problems builders face every week.</h2>
        <dl className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {INDUSTRY_STATS.map((s) => (
            <div key={s.value} className="border-l-2 border-construction pl-4">
              <dd className="text-4xl font-bold tracking-tight sm:text-5xl">{s.value}</dd>
              <dt className="mt-3 text-sm leading-relaxed text-primary-foreground/80">{s.label}</dt>
              <a href={s.href} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs text-primary-foreground/60 underline-offset-2 hover:underline">{s.source}</a>
            </div>
          ))}
        </dl>
        <blockquote className="mx-auto mt-14 max-w-3xl text-center">
          <p className="text-xl font-medium leading-relaxed sm:text-2xl">“Foresite puts your trades, clients, costs and paperwork in one place, so delays show up early and admin stops eating your week.”</p>
          <footer className="mt-4 text-sm text-primary-foreground/60">The Foresite approach</footer>
        </blockquote>
      </div>
    </section>
  );
}
