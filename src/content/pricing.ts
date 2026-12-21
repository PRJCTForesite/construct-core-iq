export type PricingTier = {
  id: 'starter' | 'professional' | 'enterprise'; name: string; audience: string; description: string;
  price: number; unit: string; futurePrice?: number; includedUsers?: number; additionalUserPrice?: number;
  /** Free client and trade places on each project. */ guestPlaces: { clients: number; trades: number }; sponsoredSeats: number; annualNote?: string; features: string[]; featured?: boolean; onboarding: string;
};
export const PRICE_TAX_NOTE = 'AUD, excluding GST';
const ANNUAL_NOTE = 'Pay annually and get 2 months free ($550 / $1,000 per user per year)';
export const PRICING_TIERS: PricingTier[] = [
  { id: 'starter', name: 'Starter', price: 55, futurePrice: 70, unit: 'per user / month', guestPlaces: { clients: 2, trades: 5 }, sponsoredSeats: 0, annualNote: ANNUAL_NOTE,
    audience: 'Trades, small contractors, small builders and emerging businesses', description: 'The essentials to organise work and keep everyone connected.',
    features: ['Projects', 'Tasks', 'Defects', 'Documents', 'Communications', 'Client Portal', 'Trade Portal', 'Basic Project Health', 'Mobile Access', '2 clients and 5 trades per project'], onboarding: 'Self-service setup · included' },
  { id: 'professional', name: 'Professional', price: 100, futurePrice: 140, unit: 'per user / month', guestPlaces: { clients: 5, trades: 30 }, sponsoredSeats: 1, annualNote: ANNUAL_NOTE, featured: true,
    audience: 'Growing builders, commercial builders and project managers', description: 'Delivery, financial visibility and intelligence for growing teams.',
    features: ['Everything in Starter', 'Advanced Reporting', 'Project Health Centre', 'Financial Management', 'Trade Directory', 'Preferred Trades', 'Advanced Permissions', 'Construction Intelligence', '5 clients and 30 trades per project', '1 sponsored Pro seat for a trade or client'], onboarding: 'Optional onboarding · up to $5,000, depending on project requirements' },
  { id: 'enterprise', name: 'Enterprise', price: 10000, unit: 'per year', includedUsers: 10, additionalUserPrice: 90, guestPlaces: { clients: 15, trades: 50 }, sponsoredSeats: 20,
    audience: 'Large organisations and multi-project portfolios', description: 'Portfolio oversight and support for construction at scale.',
    features: ['Everything in Professional', '10 Users', '15 clients and 50 trades per project', '20 sponsored Pro seats for trades and clients', 'Unlimited Projects', 'Unlimited Active Jobs', 'Portfolio Reporting', 'Enterprise Permissions', 'Capacity Analytics', 'AI Trade Recommendations', 'Priority Support', 'Dedicated Onboarding', 'Custom Integrations'], onboarding: 'Dedicated implementation · starting from $5,000+' },
];
export const PRICING_COMPARISON = [
  { feature: 'Projects', starter: 'Included', professional: 'Included', enterprise: 'Unlimited' },
  { feature: 'Tasks', starter: 'Included', professional: 'Included', enterprise: 'Included' },
  { feature: 'Defects', starter: 'Included', professional: 'Included', enterprise: 'Included' },
  { feature: 'Documents & Communications', starter: 'Included', professional: 'Included', enterprise: 'Included' },
  { feature: 'Client Portal', starter: 'Up to 2 clients per project', professional: 'Up to 5 clients per project', enterprise: 'Up to 15 clients per project' },
  { feature: 'Trade Portal', starter: 'Up to 5 trades per project', professional: 'Up to 30 trades per project', enterprise: 'Up to 50 trades per project' },
  { feature: 'Project Health', starter: 'Basic', professional: 'Project Health Centre', enterprise: 'Project Health Centre' },
  { feature: 'Reporting', starter: '—', professional: 'Advanced', enterprise: 'Advanced + portfolio' },
  { feature: 'Financial Management', starter: '—', professional: 'Included', enterprise: 'Included' },
  { feature: 'Trade Directory & Preferred Trades', starter: '—', professional: 'Included', enterprise: 'Included' },
  { feature: 'Construction Intelligence', starter: '—', professional: 'Included', enterprise: 'Includes AI trade recommendations' },
  { feature: 'Permissions', starter: '—', professional: 'Advanced', enterprise: 'Enterprise' },
  { feature: 'Portfolio Management', starter: '—', professional: '—', enterprise: 'Portfolio reporting + capacity analytics' },
  { feature: 'Integrations', starter: '—', professional: '—', enterprise: 'Custom integrations' },
  { feature: 'Priority Support', starter: '—', professional: '—', enterprise: 'Included' },
  { feature: 'Sponsored Pro seats', starter: '—', professional: '1', enterprise: '20' },
  { feature: 'Mobile Access', starter: 'Included', professional: 'Included', enterprise: 'Included' },
];
export type ParticipantTier = { id: 'free' | 'participant-pro'; name: string; price: number; unit?: string; comingSoon: boolean; features: { name: string; comingSoon: boolean }[] };
export const PARTICIPANT_TIERS: ParticipantTier[] = [
  { id: 'free', name: 'Free', price: 0, comingSoon: false, features: ['Assigned tasks and defects', 'Shared documents', 'Schedule view', 'Notifications', 'Client-safe progress overview'].map(name => ({ name, comingSoon: false })) },
  { id: 'participant-pro', name: 'Participant Pro', price: 40, unit: 'per user / month', comingSoon: true, features: ['AI document and plan search', 'Cross-builder dashboard for trades and clients working with several builders', 'Advanced personal reports and exports', 'Extended document history', 'Priority support'].map(name => ({ name, comingSoon: true })) },
];
export type AdvisoryService = { name: string; min: number; max: number; plus?: boolean; unit?: string; features: string[]; requested?: boolean };
export const ASSURANCE_SERVICES: AdvisoryService[] = [
  { name: 'Project Review', min: 750, max: 1500, features: ['Project Status Review', 'Budget Visibility Review', 'Defects & Outstanding Work', 'Action Register', 'Written Findings Report'] },
  { name: 'Delivery Review', min: 1500, max: 3500, requested: true, features: ['Programme Review', 'Trade Coordination', 'Procurement Review', 'Delivery Bottlenecks', 'Recovery Plan'] },
  { name: 'Project Risk Assessment', min: 1000, max: 2500, requested: true, features: ['Risk Register', 'Schedule Exposure', 'Cost Exposure', 'Mitigation Actions'] },
  { name: 'Project Health Review', min: 1250, max: 3000, requested: true, features: ['Programme Health', 'Financial Health', 'Defect Health', 'Communication Health', 'Overall Project Health Score'] },
];
export const DELAY_SERVICES: AdvisoryService[] = [
  { name: 'Construction Programme Review', min: 750, max: 2000, requested: true, features: [] },
  { name: 'Delay Analysis', min: 1500, max: 5000, plus: true, features: [] },
  { name: 'EOT Assessment', min: 1250, max: 3500, requested: true, features: [] },
  { name: 'Notice Management', min: 350, max: 900, unit: 'per month / project', requested: true, features: [] },
];
export const SERVICE_PACKAGES: AdvisoryService[] = [
  { name: 'Project Assurance Monthly', min: 1500, max: 1500, unit: 'per month', features: ['Monthly Review', 'Project Health Review', 'Advisory Support'] },
  { name: 'Delivery Oversight', min: 2500, max: 2500, unit: 'per month', features: ['Delivery Review', 'Risk Tracking', 'Management Meetings'] },
  { name: 'Delay Watch', min: 750, max: 750, unit: 'per month', features: ['Notice Register', 'Deadline Monitoring', 'Monthly Review'] },
  { name: 'Project Recovery', min: 3500, max: 7500, features: [] },
  { name: 'Claims Preparation', min: 2500, max: 6000, features: [] },
];
export const MOST_REQUESTED = [...ASSURANCE_SERVICES, ...DELAY_SERVICES].filter(service => service.requested);
export const guestPlacesLabel = (tier: Pick<PricingTier, 'guestPlaces'>) => `${tier.guestPlaces.clients} clients and ${tier.guestPlaces.trades} trades per project`;
export const money = (value: number) => `$${value.toLocaleString('en-US')}`;
export const servicePrice = (service: AdvisoryService) => `${money(service.min)}${service.max === service.min ? '' : ` – ${money(service.max)}`}${service.plus ? '+' : ''}`;
export const PRICING_FAQ = [
  { question: 'Do clients and trades cost extra?', answer: 'No. Clients and trades join your projects with free accounts, with the basics they need to work with you. Each plan includes a number of client and trade places per project (Starter 2 clients and 5 trades, Professional 5 and 30, Enterprise 15 and 50). If a client or trade gets their own paid Foresite account, they stop using up one of your places. Builders on Professional or Enterprise can also sponsor Pro seats (1 on Professional, 20 on Enterprise). Only your own staff count as paid users.' },
  { question: 'How is Enterprise priced?', answer: 'Enterprise is $10,000 per year (AUD, excluding GST) including 10 internal users, 20 sponsored Pro seats for trades and clients, unlimited projects and unlimited active jobs. Additional internal users are $90 per user per month.' },
  { question: 'Are advisory services included in my subscription?', answer: 'No. Advisory services and service packages are optional and separately priced. Software subscriptions remain separate; package scope is agreed during consultation.' },
  { question: 'Will pricing change after the beta?', answer: 'Beta pricing is in effect for founding members. Rates will be confirmed at full launch.' },
  { question: 'Is implementation included?', answer: 'Starter includes self-service setup. Professional offers optional onboarding up to $5,000 depending on requirements. Enterprise dedicated implementation starts at $5,000+.' },
  { question: 'Do prices include GST?', answer: 'No. All prices are in Australian dollars and exclude GST, which is added at checkout.' },
  { question: 'Is there an annual discount?', answer: 'Yes. Pay annually and get 2 months free on Starter and Professional (Starter $550, Professional $1,000 per user per year).' },
];
