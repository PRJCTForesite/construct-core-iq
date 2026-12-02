import { DashboardWidgets, type DashboardSection, type DashboardWidget } from "@/components/app/DashboardWidgets";
import { AlertsTile, CashflowTile, HealthTile, InsightsTile, KpiTile, PrioritiesTile, ProjectHealthTile, ProjectsTile, QuickActionsTile, UpcomingTile } from "@/components/app/DashboardTiles";
import { PageHeading } from "@/components/app/primitives";
import { createFileRoute } from "@tanstack/react-router";
import { DASHBOARD_KPIS, DEMO_USER, HEALTH_SCORE, TODAY_LABEL } from "@/content/app";
import type { WidgetSize } from "@/lib/workspace-preferences";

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
  const widgets: DashboardWidget[] = [
    { id: "health", group: "command", title: "Business Health Score", content: (size) => <HealthTile size={size} /> },
    { id: "alerts", group: "command", title: "Critical Alerts", content: (size) => <AlertsTile size={size} /> },
    ...DASHBOARD_KPIS.map((kpi) => ({ id: KPI_IDS[kpi.label as keyof typeof KPI_IDS], group: KPI_GROUP[KPI_IDS[kpi.label as keyof typeof KPI_IDS]], title: kpi.label, size: "small" as const, content: (size: WidgetSize) => <KpiTile kpi={kpi} size={size} /> })),
    { id: "priorities", group: "schedule", title: "Today's Priorities", content: (size) => <PrioritiesTile size={size} /> },
    { id: "upcoming", group: "schedule", title: "Upcoming Today", content: (size) => <UpcomingTile size={size} /> },
    { id: "projects", group: "schedule", title: "Projects Requiring Attention", size: "wide", content: (size) => <ProjectsTile size={size} /> },
    { id: "insights", group: "tools", title: "AI Insights", content: (size) => <InsightsTile size={size} /> },
    { id: "quick-actions", group: "tools", title: "Quick Actions", content: (size) => <QuickActionsTile size={size} /> },
    { id: "cashflow", group: "financial", title: "Cashflow", size: "wide", content: (size) => <CashflowTile size={size} /> },
    { id: "project-health", group: "quality", title: "Project health breakdown", size: "wide", content: (size) => <ProjectHealthTile size={size} /> },
  ];
  return <div className="space-y-6"><PageHeading title={`Good morning, ${DEMO_USER.firstName}.`} meta={`${TODAY_LABEL} · Sample workspace`} /><DashboardWidgets widgets={widgets} sections={SECTIONS} /></div>;
}
