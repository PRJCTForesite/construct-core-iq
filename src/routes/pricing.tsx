import { Link, createFileRoute } from '@tanstack/react-router';
import { PlanComparison } from "@/components/site/PlanComparison";
import { Check, ArrowRight, Users, HardHat, Building2 } from 'lucide-react';
import { useState } from 'react';
import { Section, SectionHeading } from '@/components/site/Section';
import { PlanCards } from '@/components/site/PlanCards';
import { Button } from '@/components/ui/button';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { PRICING_FAQ, PRICING_TIERS, ASSURANCE_SERVICES, DELAY_SERVICES, SERVICE_PACKAGES, MOST_REQUESTED, PARTICIPANT_TIERS, money, servicePrice, type AdvisoryService } from '@/content/pricing';

const title = 'Foresite Pricing — Software Plans & Optional Advisory Services';
const description = 'Starter $55/user/month, Professional $100/user/month and Enterprise $10,000/year (AUD, excluding GST). Clients and trades included at no cost; optional Participant Pro $40/user/month. Explore optional implementation and construction advisory services.';
export const Route = createFileRoute('/pricing')({
  staticData: { sitemap: true },
  head: () => ({ meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: PricingPage,
});
function ServiceCards({ services }: { services: AdvisoryService[] }) {
  return <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">{services.map(service => <article key={service.name} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-6">
    {service.requested && <p className="mb-3 text-xs font-semibold text-azure">Most Requested</p>}
    <h3 className="text-lg font-semibold text-foreground">{service.name}</h3>
    <p className="mt-4 text-2xl font-semibold text-foreground">{servicePrice(service)}</p>{service.unit && <p className="mt-1 text-sm text-muted-foreground">{service.unit}</p>}
    <ul className="my-5 flex-1 space-y-2">{service.features.map(feature => <li key={feature} className="flex items-start gap-2 text-sm text-secondary-foreground"><Check className="mt-0.5 size-4 shrink-0 text-azure" />{feature}</li>)}</ul>
    <Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal text-center"><Link to="/contact" search={{ enquiry: 'advisory', service: service.name }}>Request Consultation <ArrowRight className="size-4 shrink-0" /></Link></Button>
  </article>)}</div>;
}
function PricingPage() {
  const [view, setView] = useState('software');
  return <>
    <section className="border-b border-border bg-surface">
      <div className="container-page py-12 md:py-16">
        <p className="text-sm font-semibold text-azure">Foresite / Pricing &amp; Professional Services</p>
        <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-tight text-foreground md:text-5xl">Simple Pricing For Growing Construction Businesses.</h1>
        <p className="mt-5 max-w-2xl text-lg text-secondary-foreground">Choose the platform that suits your organisation today and scale as your projects grow.</p>
        <div className="mt-7 flex flex-wrap gap-5 text-sm font-medium text-foreground">{['Clients Included', 'Trades Included', 'Only Pay For Internal Users'].map(item => <span key={item} className="flex items-center gap-2"><Check className="size-4 text-azure" />{item}</span>)}</div>
      </div>
    </section>
    <div className="border-b border-border bg-background"><div className="container-page py-4"><Tabs value={view} onValueChange={setView}><TabsList className="h-auto flex-wrap"><TabsTrigger value="software">Software Subscriptions</TabsTrigger><TabsTrigger value="services">Professional Services</TabsTrigger></TabsList></Tabs></div></div>
    {view === 'software' ? <div role="region" aria-label="Software Subscriptions">
      <Section className="py-12 md:py-14"><SectionHeading title="Software subscription plans" /><div className="mt-8"><PlanCards /></div><p className="mt-6 text-sm text-muted-foreground">Beta pricing is in effect for founding members. Rates will be confirmed at full launch. Implementation and advisory services are separate.</p></Section>
      <Section tone="surface"><SectionHeading title="Compare Plans" description="Choose the capabilities your internal team needs. Every plan includes free client and trade places on each project." />
        <div className="mt-8"><PlanComparison /></div>
      </Section>
      <Section><SectionHeading title="Only Pay For Internal Users." description="Foresite is designed to connect builders, clients and trades without charging every stakeholder separately." /><div className="mt-8 grid gap-5 md:grid-cols-3">{[{ label: 'Clients Join Free', text: '2, 5 or 15 client places per project, depending on your plan.', Icon: Users }, { label: 'Trades Join Free', text: '5, 30 or 50 trade places per project, depending on your plan.', Icon: HardHat }, { label: 'Only Staff Are Paid Users', text: 'Clients and trades never use one of your paid seats.', Icon: Building2 }].map(({ label, text, Icon }) => <article key={label} className="rounded-lg border border-border p-6"><Icon className="size-6 text-azure" /><h3 className="mt-4 text-lg font-semibold">{label}</h3><p className="mt-2 text-sm text-muted-foreground">{text}</p></article>)}</div></Section>
      <Section tone="surface"><SectionHeading title="For trades and clients" /><div className="mt-8 grid gap-5 md:grid-cols-2">{PARTICIPANT_TIERS.map(tier => <article key={tier.id} className="flex min-w-0 flex-col rounded-lg border border-border bg-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl font-semibold">{tier.name}</h3>{tier.comingSoon && <span className="rounded-md bg-muted px-2 py-1 text-xs font-semibold text-muted-foreground">Coming soon</span>}</div>
        <p className="mt-5 text-4xl font-semibold">{money(tier.price)}</p>{tier.unit && <p className="mt-1 text-sm text-secondary-foreground">{tier.unit} · AUD, excluding GST</p>}
        <ul className="my-5 flex-1 space-y-2.5">{tier.features.map(f => <li key={f.name} className="flex items-start gap-2 text-sm text-secondary-foreground"><Check className="mt-0.5 size-4 shrink-0 text-azure" /><span className="min-w-0">{f.name}{f.comingSoon && <span className="ml-2 whitespace-nowrap rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">Coming soon</span>}</span></li>)}</ul>
        {tier.comingSoon ? <Button disabled variant="outline">Coming soon</Button> : <Button asChild variant="outline"><Link to="/contact">Apply for Beta Access</Link></Button>}
      </article>)}</div><p className="mt-6 text-sm text-muted-foreground">Builders on Professional or Enterprise can sponsor Pro seats for the trades and clients on their projects.</p></Section>
      <Section tone="surface"><SectionHeading eyebrow="Implementation & Onboarding" title="Implementation Options." /><div className="mt-8 grid gap-5 md:grid-cols-3">{PRICING_TIERS.map(tier => <article key={tier.id} className="rounded-lg border border-border bg-card p-6"><h3 className="text-lg font-semibold">{tier.name}</h3><p className="mt-4 text-secondary-foreground">{tier.onboarding}</p></article>)}</div><Button variant="outline" className="mt-7" onClick={() => setView('services')}>Explore Optional Advisory Services <ArrowRight /></Button></Section>
    </div> : <div role="region" aria-label="Professional Services">
      <Section className="py-12 md:py-14"><SectionHeading eyebrow="Foresite Advisory Services" title="Construction Intelligence Beyond The Software." description="When additional expertise is needed, Foresite offers project assurance, delivery reviews and claims support services delivered by experienced construction professionals." /><p className="mt-5 border-l-2 border-azure pl-4 text-sm font-medium text-foreground">These services are optional and are separate from software subscriptions.</p>
        <h3 className="mt-10 text-lg font-semibold">Most Requested Services</h3><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{MOST_REQUESTED.map(service => <Button key={service.name} asChild variant="outline" className="h-auto min-h-12 justify-between whitespace-normal text-left"><Link to="/contact" search={{ enquiry: 'advisory', service: service.name }}>{service.name}<ArrowRight className="size-4 shrink-0" /></Link></Button>)}</div>
      </Section>
      <Section tone="surface"><SectionHeading eyebrow="Project Assurance Services" title="Founder Advisory Services" /><ServiceCards services={ASSURANCE_SERVICES} /></Section>
      <Section><SectionHeading title="Delay & Claims Services" description="Helping builders maintain contractual compliance, manage delays and organise evidence." /><ServiceCards services={DELAY_SERVICES} /></Section>
      <Section tone="surface"><SectionHeading eyebrow="Combined Service Packages" title="Software + Advisory Packages" description="Optional ongoing support alongside your Foresite software. Software licences are priced separately; package scope is agreed during consultation." /><ServiceCards services={SERVICE_PACKAGES} /><p className="mt-6 text-sm text-muted-foreground">All prices are in AUD and exclude GST.</p></Section>
    </div>}
    <Section><SectionHeading title="Frequently Asked Questions" /><Accordion type="single" collapsible className="mt-8 max-w-3xl">{PRICING_FAQ.map(item => <AccordionItem key={item.question} value={item.question}><AccordionTrigger className="text-left">{item.question}</AccordionTrigger><AccordionContent>{item.answer}</AccordionContent></AccordionItem>)}</Accordion></Section>
    <Section tone="navy"><SectionHeading tone="light" title="Whether You Need Software Or Support, Foresite Has You Covered." /><div className="mt-8 flex flex-wrap gap-3"><Button asChild className="bg-azure text-azure-foreground hover:bg-azure/90"><Link to="/contact">Apply for Beta Access</Link></Button><Button asChild variant="outline"><Link to="/contact" search={{ enquiry: 'demo' }}>Book a Demo</Link></Button><Button asChild variant="outline" className="h-auto min-h-9 whitespace-normal"><Link to="/contact" search={{ enquiry: 'advisory' }}>Request Advisory Consultation</Link></Button></div></Section>
  </>;
}
