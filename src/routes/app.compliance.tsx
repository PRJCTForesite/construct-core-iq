import { createFileRoute } from "@tanstack/react-router";
import { CompliancePage } from "@/components/platform/Compliance";

export const Route = createFileRoute("/app/compliance")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:title", content: "Compliance \u2014 Foresite OS" },
      { property: "og:description", content: "Trade insurance, licences, tickets and SWMS: kept current by trades and reviewed by builders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Compliance — Foresite OS" },
      { name: "description", content: "Trade insurance, licences, tickets and SWMS: kept current by trades and reviewed by builders." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CompliancePage,
});
