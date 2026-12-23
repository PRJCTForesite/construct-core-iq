import { DefectsWorkflow } from '@/components/platform/DefectsWorkflow';
import { createFileRoute } from "@tanstack/react-router";
import { Camera, Plus, SlidersHorizontal } from "lucide-react";

import { DOT_TONE, PageHeading, Panel, Pill, type Tone } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { DEFECT_COLUMNS } from "@/content/app";

export const Route = createFileRoute("/app/defects")({
  staticData: { sitemap: false },
  validateSearch: (s: Record<string, unknown>): {q?:string|undefined;project?:string|undefined;status?:string|undefined;filter?:string|undefined;mine?:string|undefined;defect?:string|undefined} => ({...(s['mine']==='1'||s['mine']===1||s['mine']===true?{mine:'1'}:{}),...(typeof s['defect']==='string'||typeof s['defect']==='number'?{defect:String(s['defect'])}:{}),...(typeof s['q']==='string'?{q:s['q']}:{}),...(typeof s['project']==='string'?{project:s['project']}:{}),...(typeof s['status']==='string'?{status:s['status']}:{}),...(typeof s['filter']==='string'?{filter:s['filter']}:{})}),
  head: () => ({
    meta: [
      { property: "og:title", content: "Defects \u2014 Foresite OS" },
      { property: "og:description", content: "Project-grouped defects, overdue summaries and fix approval." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Defects — Foresite OS" },
      { name: "description", content: "Project-grouped defects, overdue summaries and fix approval." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DefectsPage,
});

function DefectsPage() { return <DefectsWorkflow/>; }
