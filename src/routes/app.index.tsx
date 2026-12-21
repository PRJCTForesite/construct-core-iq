import { DashboardWidgets, type DashboardSection, type DashboardWidget } from "@/components/app/DashboardWidgets";
import { AlertsTile, CashflowTile, HealthTile, InsightsTile, KpiTile, PrioritiesTile, ProjectHealthTile, ProjectsTile, QuickActionsTile, UpcomingTile } from "@/components/app/DashboardTiles";
import { PageHeading } from "@/components/app/primitives";
import { createFileRoute } from "@tanstack/react-router";
import { DASHBOARD_KPIS, DEMO_USER, HEALTH_SCORE, TODAY_LABEL } from "@/content/app";
import type { WidgetId, WidgetSize } from "@/lib/workspace-preferences";
import { LiveTile } from "@/components/app/DashboardLiveTiles";
import { handleDashboardAuthError, useDashboardLive } from "@/components/app/useDashboardLive";
import { useMemo, type ReactNode } from "react";
import { ParticipantNudge } from "@/components/billing/ParticipantNudge";
import { usePlatform } from "@/components/platform/PlatformProvider";

export const Route = createFileRoute("/app/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:title", content: "Dashboard \u2014 Foresite OS" },
      { property: "og:description", content: "Business health score, critical alerts, today's priorities and cashflow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Dashboard — Foresite OS" },
      { name: "description", content: "Business health score, critical alerts, today's priorities and cashflow." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

const pillar = (label: string) => Number.parseInt(HEALTH_SCORE.breakdown.find((item) => item.label.startsWith(label))?.value ?? "", 10) || undefined;
const KPI_GROUP = { invoices: "financial", "projects-count": "schedule", "defects-count": "quality", "cashflow-count": "financial" } as const;
// Health score is the apex; its pillars group the figures that feed it, then supporting tools.
const SECTIONS: DashboardSection[] = [
  { id: "command", title: "Business health", tier: "apex", accent: "navy", summary: "Overall score and critical alerts" },
  { id: "financial", title: "Financials", tier: "pillar", accent: "good", score: pillar("Financial"), summary: "Cashflow, outstanding invoices and trend" },
  { id: "schedule", title: "Schedule & communication", tier: "pillar", accent: "azure", score: pillar("Schedule"), summary: "Active projects, today's priorities and upcoming meetings" },
  { id: "quality", title: "Quality & defects", tier: "pillar", accent: "orange", score: pillar("Defect"), summary: "Open defects and project health breakdown" },
  { id: "tools", title: "Insights & actions", tier: "support", accent: "slate", summary: "AI insights and quick actions" },
];

const KPI_IDS = { "Outstanding Invoices": "invoices", "Active Projects": "projects-count", "Open Defects": "defects-count", "Monthly Cashflow": "cashflow-count" } as const;

function DashboardPage() {
  const dash = useDashboardLive();
  // Live mode: every widget except Quick Actions reads the server's overview; sample figures are never shown.
  const tile = (id: WidgetId, title: string, sample: (size: WidgetSize) => ReactNode) => (size: WidgetSize) => (dash.live ? <LiveTile id={id} title={title} size={size} overview={dash.overview} onRetry={dash.retry} /> : sample(size));
  const upcomingTitle = dash.live ? "Upcoming (next 7 days)" : "Upcoming Today";
  const widgets: DashboardWidget[] = [
    { id: "health", group: "command", title: "Business Health Score", content: tile("health", "Business Health Score", (size) => <HealthTile size={size} />) },
    { id: "alerts", group: "command", title: "Critical Alerts", content: tile("alerts", "Critical Alerts", (size) => <AlertsTile size={size} />) },
    ...DASHBOARD_KPIS.map((kpi) => { const id = KPI_IDS[kpi.label as keyof typeof KPI_IDS]; return { id, group: KPI_GROUP[id], title: kpi.label, size: "small" as const, content: tile(id, kpi.label, (size) => <KpiTile kpi={kpi} size={size} />) }; }),
    { id: "priorities", group: "schedule", title: "Today's Priorities", content: tile("priorities", "Today's Priorities", (size) => <PrioritiesTile size={size} />) },
    { id: "upcoming", group: "schedule", title: upcomingTitle, content: tile("upcoming", upcomingTitle, (size) => <UpcomingTile size={size} />) },
    { id: "projects", group: "schedule", title: "Projects Requiring Attention", size: "wide", content: tile("projects", "Projects Requiring Attention", (size) => <ProjectsTile size={size} />) },
    { id: "insights", group: "tools", title: "AI Insights", content: tile("insights", "AI Insights", (size) => <InsightsTile size={size} />) },
    { id: "quick-actions", group: "tools", title: "Quick Actions", content: (size) => <QuickActionsTile size={size} /> },
    { id: "cashflow", group: "financial", title: "Cashflow", size: "wide", content: tile("cashflow", "Cashflow", (size) => <CashflowTile size={size} />) },
    { id: "project-health", group: "quality", title: "Project health breakdown", size: "wide", content: tile("project-health", "Project health breakdown", (size) => <ProjectHealthTile size={size} />) },
  ];
  const today = dash.live ? new Date().toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : TODAY_LABEL;
  const { outsideCompany } = usePlatform();
  const heading = dash.live ? `Good morning${dash.firstName ? `, ${dash.firstName}` : ""}.` : `Good morning, ${DEMO_USER.firstName}.`;
  const account = useMemo(() => (dash.api ? { api: dash.api, organisationId: dash.organisationId, role: dash.role, onError: handleDashboardAuthError } : undefined), [dash.api, dash.organisationId, dash.role]);
  // Pillar scores are sample figures, so they are left off in live mode.
  const sections = dash.live ? SECTIONS.map(({ score: _score, ...section }) => section) : SECTIONS;
  return <div className="space-y-6"><ParticipantNudge outside={dash.live && outsideCompany} /><PageHeading title={heading} meta={`${today} · ${dash.live ? dash.organisationName ?? "Your organisation" : "Sample workspace"}`} /><DashboardWidgets widgets={widgets} sections={sections} {...(account ? { account } : {})} /></div>;
}
