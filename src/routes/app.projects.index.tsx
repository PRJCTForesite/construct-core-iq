import { CardGridSkeleton } from "@/components/app/PageSkeleton";
import { useState } from "react";
import { usePlatform } from "@/components/platform/PlatformProvider";
import { money, projectValueHidden } from "@/content/platform";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search } from "lucide-react";

import { Avatar, Meter, PageHeading, Panel, Pill, StatusPill, type Tone } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { PROJECT_ROWS } from "@/content/app";
import { LiveDataNotice } from "@/components/platform/LiveDataPanel";

export const Route = createFileRoute("/app/projects/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:title", content: "Projects \u2014 Foresite OS" },
      { property: "og:description", content: "All active construction projects with status, progress, budget and AI flags." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Projects — Foresite OS" },
      { name: "description", content: "All active construction projects with status, progress, budget and AI flags." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProjectsPage,
});

const STATUS_TONE: Record<string, Tone | undefined> = { "At Risk": "warn", Delayed: "bad", "On Track": "good" };

function ProjectsPage() {
 const store=usePlatform();
 const [search,setSearch]=useState("");
 const rows=store.records.filter(r=>r.kind==="Project" && r.title.toLowerCase().includes(search.toLowerCase())).map(r=>({...PROJECT_ROWS.find(x=>x.id===r.id),id:r.id,name:r.title,status:r.status,progress:r.progress,budget:projectValueHidden(r)?"Not shared":store.can("Financials")?money(r.amount):"Access Restricted",milestone:r.notes,address:r.address??"",client:r.client??"",type:r.category!=="Project"?r.category:"",photo:r.photo??""}));
 const all=store.records.filter(r=>r.kind==="Project");
 const tally=(status:string)=>all.filter(r=>r.status===status).length;
  return (
    <div className="space-y-6">
      <PageHeading
        title="Projects"
        meta={`${all.length} ${all.length===1?"project":"projects"} · ${tally("At Risk")} at risk · ${tally("Delayed")} delayed`}
        actions={
          <Button onClick={()=>store.create("Project")} size="sm" className="bg-azure text-azure-foreground hover:bg-azure/90">
            <Plus className="h-4 w-4" /> New Project
          </Button>
        }
      />

      <LiveDataNotice />

      <label className="relative block max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <span className="sr-only">Search projects</span>
        <input
          type="search"
          value={search}
          onChange={e=>setSearch(e.target.value)}
          placeholder="Search projects, clients or addresses"
          className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-azure focus:ring-2 focus:ring-azure/20"
        />
      </label>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => (
          <Link key={row.id} to="/app/projects/$projectId" params={{ projectId: row.id }} data-record-title={row.name} className="group block rounded-xl">
            <Panel className="h-full transition-colors group-hover:border-azure/40">
              {row.photo && <img src={row.photo} alt="" width={640} height={240} loading="lazy" className="mb-4 h-28 w-full rounded-lg object-cover" />}
              <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <Avatar initials={row.name.split(" ").map((p) => p[0]).join("").slice(0, 2)} className="h-10 w-10 text-xs" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-foreground">{row.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{row.milestone ? `Next: ${row.milestone}` : row.address || "No milestone set"}</span>
                  {(row.client || row.type) && <span className="block truncate text-xs text-muted-foreground">{[row.client, row.type].filter(Boolean).join(" · ")}</span>}
                </span>
                <StatusPill tone={STATUS_TONE[row.status] ?? "muted"}>{row.status}</StatusPill>
              </div>

              <div className="mt-5 space-y-2">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Completion</span>
                  <span className="tabular-nums text-foreground">{row.progress}%</span>
                </div>
                <Meter value={row.progress} tone={STATUS_TONE[row.status] === "bad" ? "bad" : "info"} />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm font-medium tabular-nums text-foreground">{row.budget}</span>
                {row.flag && <Pill tone={row.flag.tone}>{row.flag.label}</Pill>}
              </div>
            </Panel>
          </Link>
        ))}
      </div>
      {!rows.length && store.liveData.status === "connecting" && !search ? <CardGridSkeleton label="Loading projects" /> : !rows.length && <p className="py-10 text-center text-sm text-muted-foreground">{search ? "No matching projects" : "No projects yet. Use New Project to add your first one."}</p>}
    </div>
  );
}
