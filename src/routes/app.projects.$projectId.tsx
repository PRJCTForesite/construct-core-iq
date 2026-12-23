import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ContactActions, ItemButton } from '@/components/platform/ItemActions';
import { useLiveIdentity } from '@/components/access/OrganisationSwitcher';
import { canSignOff } from '@/content/workflow';
import { awaitsSignOff } from '@/lib/screen-rules';
import { useState } from "react";
import { ProjectTab } from "@/components/platform/ProjectExpansion";
import { usePlatform } from "@/components/platform/PlatformProvider";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Camera, MapPin, Sparkles } from "lucide-react";

import {
  Avatar,
  DOT_TONE,
  Meter,
  PageHeading,
  Panel,
  Pill,
  Ring,
  StatusPill,
} from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { PROJECT_DETAIL, PROJECT_ROWS } from "@/content/app";
import { money, projectValueHidden } from "@/content/platform";
import { DocumentsLive } from "@/components/platform/DocumentsLive";
import { DefectsLivePanel } from "@/components/platform/DefectsLive";
import { ProjectTeamLive } from "@/components/platform/ProjectTeamLive";
import { ProjectCompliance } from "@/components/platform/Compliance";
import { SAMPLE_PROJECT_ID } from "@/lib/services/compliance";

export const Route = createFileRoute("/app/projects/$projectId")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:title", content: "Project overview \u2014 Foresite OS" },
      { property: "og:description", content: "Project programme, budget, defects, photos and activity in one view." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Project overview — Foresite OS" },
      { name: "description", content: "Project programme, budget, defects, photos and activity in one view." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ProjectDetailPage,
  notFoundComponent: () => <p className="text-sm text-muted-foreground">Project not found.</p>,
});

const formatDay = (value: string) => {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
};

function ProjectDetailPage() {
  const { projectId } = Route.useParams();
  const store = usePlatform();
  const liveMode=useLiveIdentity()!==null;
  const [tab,setTab] = useState("Overview");
  const live = store.records.find(r=>r.kind==="Project" && r.id===projectId);
  const row = PROJECT_ROWS.find((item) => item.id === projectId);
  const base = { ...PROJECT_DETAIL, completion: live?.progress ?? row?.progress ?? PROJECT_DETAIL.completion, name: live?.title ?? row?.name ?? PROJECT_DETAIL.name, status: live?.status ?? row?.status ?? PROJECT_DETAIL.status };
  // Database projects show their own address, dates and value; other panels remain illustrative.
  const remote = live?.remote;
  const project = remote && live ? {
    ...base,
    initials: live.title.split(/\s+/).map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase() || "P",
    address: live.address || "No site address",
    client: remote.clientId != null ? `Client #${remote.clientId}` : "No client linked",
    dates: [live.startDate && `Starts ${formatDay(live.startDate)}`, live.date && `Due ${formatDay(live.date)}`].filter(Boolean).join(" · ") || "No dates set",
    contract: projectValueHidden(live) ? 'Project value not shared' : `${money(live.amount)} project value`,
  } : base;

  const activity=store.records.filter(r=>r.kind!=='Project'&&r.project===project.name&&(liveMode?r.kind==='Task':true));
  if(liveMode&&!live)return <p className="py-8 text-muted-foreground">{store.liveData.status==='connecting'?'Loading project…':'Project not found.'}</p>;
  return (
    <div className="space-y-6">
      <Link to="/app/projects" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> All projects
      </Link>

      <div className="rounded-xl border border-border bg-card p-5 shadow-panel">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex w-full min-w-0 items-center gap-4 sm:w-auto">
            <Avatar initials={project.initials} className="h-12 w-12 rounded-xl text-sm" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">{project.name}</h1>
                <StatusPill tone={project.status === "On Track" ? "good" : project.status === "Delayed" ? "bad" : "warn"}>
                  {project.status}
                </StatusPill>
              </div>
              <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{project.address} · {project.client}</span>
              </p>
              <p className="text-xs text-muted-foreground">
                {project.dates} · {project.contract}
              </p>
            </div>
          </div>
          <Button onClick={()=>store.create("Communication")} size="sm" className="shrink-0 bg-azure text-azure-foreground hover:bg-azure/90">
            Update client
          </Button>
        </div>

        <nav className="mt-5 -mb-1 flex flex-wrap gap-1" aria-label="Project sections">
          {["Overview","Tasks","Programme","Communications","Documents","Financials","Variations","Defects","Compliance","Photos","Timeline"].map(label => (
            <Button key={label} variant={label===tab ? "secondary" : "ghost"} size="sm" onClick={()=>setTab(label)}>{label}</Button>
          ))}
        </nav>
      </div>


      {tab === "Compliance" ? (liveMode && !remote ? <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">Compliance is not available for this project yet.</p> : <ProjectCompliance projectId={liveMode && remote ? remote.id : SAMPLE_PROJECT_ID} />) : tab === "Documents" && remote ? <DocumentsLive projectId={remote.id} /> : tab === "Defects" && remote && liveMode ? <DefectsLivePanel projectId={remote.id} /> : tab !== "Overview" ? <ProjectTab project={project.name} tab={tab} /> : liveMode ? <div className="grid gap-4 lg:grid-cols-2"><Panel title="Completion"><Ring value={project.completion} label={`${project.completion}%`} sub="complete"/><p className="mt-4 text-sm text-muted-foreground">Progress supplied by your Foresite server.</p></Panel>{remote&&<ProjectTeamLive projectId={remote.id}/>}<Panel title="Activity"><ul className="divide-y divide-border">{activity.map(r=><li key={r.id} className="py-3"><ItemButton record={r}/><p className="text-xs text-muted-foreground">{r.status} · {r.person}</p></li>)}</ul>{!activity.length&&<p className="text-sm text-muted-foreground">No task activity recorded.</p>}</Panel><Panel title="Project insights"><p className="text-sm text-muted-foreground">Health, budget, photos and insights are not connected yet.</p></Panel></div> : <>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.7fr)]">
        <Panel title="Completion">
          <div className="flex flex-col items-center gap-5">
            <Ring value={project.completion} label={`${project.completion}%`} sub="complete" />
            <ul className="w-full space-y-3">
              {project.health.map((item) => (
                <li key={item.label}>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-secondary-foreground">{item.label}</span>
                    <span className="font-medium text-foreground">{item.value}</span>
                  </div>
                  <Meter value={item.share} tone={item.tone} className="mt-1.5" />
                  <p className="mt-1 text-[0.6875rem] text-muted-foreground">{item.meta}</p>
                </li>
              ))}
            </ul>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel
            title={
              <span className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-azure" /> AI Project Summary
              </span>
            }
            className="border-azure/25 bg-azure/[0.04]"
          >
            <p className="text-sm leading-relaxed text-secondary-foreground">{project.aiSummary}</p>
          </Panel>

          <Panel title="Project Programme" action={<Button size="sm" variant="ghost" onClick={()=>setTab("Programme")}>Full programme</Button>}>
            <div className="space-y-3">
              {project.programme.map((phase) => (
                <div key={phase.phase} className="grid grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)] items-center gap-3">
                  <span className="truncate text-xs text-secondary-foreground">{phase.phase}</span>
                  <span className="relative block h-6 rounded bg-muted">
                    <span
                      className={`absolute inset-y-0 flex items-center justify-center rounded px-2 text-[0.625rem] font-medium text-background ${DOT_TONE[phase.tone]}`}
                      style={{ left: `${phase.start}%`, width: `${phase.width}%` }}
                    >
                      <span className="truncate">{phase.state}</span>
                    </span>
                  </span>
                </div>
              ))}
              <div className="grid grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)] gap-3">
                <span />
                <span className="flex justify-between text-[0.6875rem] text-muted-foreground">
                  {project.programmeMonths.map((month) => (
                    <span key={month}>{month}</span>
                  ))}
                </span>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Panel title="Recent Photos" action={<Button size="sm" variant="ghost" onClick={()=>setTab("Photos")}>Open photos</Button>} subtitle={project.photos.last}>
          <div className="grid grid-cols-3 gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="grid aspect-square place-items-center rounded-lg bg-surface">
                <Camera className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {project.photos.count} · <span className="text-construction">{project.photos.note}</span>
          </p>
        </Panel>

        <Panel title="Budget Summary">
          <dl className="grid grid-cols-2 gap-4">
            {[
              ["Contract", project.budget.contract],
              ["Spent", project.budget.spent],
              ["Variations", project.budget.variations],
              ["Margin", project.budget.margin],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <Meter value={project.budget.spentShare} className="mt-5" />
          <div className="mt-2 flex justify-between text-[0.6875rem] text-muted-foreground">
            <span>{project.budget.spentLabel}</span>
            <span>{project.budget.remainingLabel}</span>
          </div>

          <ul className="mt-5 space-y-3 border-t border-border pt-4">
            {project.actions.map((item) => (
              <li key={item.title}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="text-sm font-medium text-foreground">{activity.find(r=>item.title.includes('Variation')?r.kind==='Variation':item.title.includes('Framing')?r.kind==='Task':false)?<ItemButton record={activity.find(r=>item.title.includes('Variation')?r.kind==='Variation':r.kind==='Task')!}>{item.title}</ItemButton>:item.title}</div>
                  <Pill tone={item.tone}>{item.tag}</Pill>
                </div>
                <p className="text-xs text-muted-foreground">{item.meta}</p>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-4">
          <Panel title="Activity" bodyClassName="space-y-4">
            {activity.map(item=><div key={item.id} className="space-y-1"><ItemButton record={item} className="block text-sm font-medium"/><p className="text-xs text-muted-foreground">{item.kind} · {item.person} · {item.date}</p></div>)}
            {!activity.length&&<p className="text-sm text-muted-foreground">No recorded activity yet.</p>}
          </Panel>

          {remote ? <ProjectTeamLive projectId={remote.id} /> : <Panel title="Project Team" bodyClassName="space-y-3">
            {project.team.map((member) => (
              <div key={member.name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                <Avatar initials={member.initials} />
                <span className="min-w-0">
                  <ContactActions name={member.name} email={store.records.find(r=>r.person===member.name||r.title===member.name)?.email??''} phone={store.records.find(r=>r.person===member.name||r.title===member.name)?.phone??''} {...(store.records.find(r=>r.kind==='Trade'&&(r.person===member.name||r.title===member.name))?{profile:<DropdownMenuItem asChild><Link to="/app/trades/$tradeId" params={{tradeId:store.records.find(r=>r.kind==='Trade'&&(r.person===member.name||r.title===member.name))!.id}}>View profile</Link></DropdownMenuItem>}: {})}/>
                  <span className="block truncate text-xs text-muted-foreground">{member.role}</span>
                </span>
                {"badge" in member && member.badge ? <Pill tone="info">{member.badge}</Pill> : null}
              </div>
            ))}
          </Panel>}
        </div>
      </div>
      </>}
    </div>
  );
}
