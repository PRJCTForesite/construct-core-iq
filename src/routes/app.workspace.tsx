import { DefectsEmbedded } from '@/components/platform/DefectsLive';
import { useLiveIdentity } from '@/components/access/OrganisationSwitcher';
import { ItemButton, CompletedTasks } from '@/components/platform/ItemActions';
import { completeForDisplay, taskSections, contactHref, SAMPLE_DAY } from '@/lib/screen-rules';
import { isoDay } from '@/lib/dashboard-live';
import { formatAuDate } from '@/lib/form-kit';
import { canSignOff } from '@/content/workflow';
import { WorkspaceExpansion } from "@/components/platform/ProjectExpansion";
import { usePlatform } from "@/components/platform/PlatformProvider";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Sparkles } from "lucide-react";

import { Panel, PageHeading, StatTile } from "@/components/app/primitives";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { DAILY_BRIEF, DEMO_USER, WORKSPACE_KPIS } from "@/content/app";

export const Route = createFileRoute("/app/workspace")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { property: "og:title", content: "My Workspace \u2014 Foresite OS" },
      { property: "og:description", content: "Your AI daily brief, tasks, calls, approvals and pinned projects." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "My Workspace — Foresite OS" },
      { name: "description", content: "Your AI daily brief, tasks, calls, approvals and pinned projects." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: WorkspacePage,
});

function WorkspacePage() {
 const store=usePlatform(); const identity=useLiveIdentity();const live=identity!==null;
 const today=live?isoDay(new Date()):SAMPLE_DAY;
 const tasks=store.records.filter(r=>r.kind==='Task'&&r.person===(identity?.name??DEMO_USER.name));
 const {open}=taskSections(tasks);
 const records=store.records.filter(r=>!live||r.kind==='Project'||r.kind==='Task');
 const contacts=!live?records.filter(r=>r.kind==='Client'||r.kind==='Trade'):[];
 return <div className="space-y-6"><PageHeading title="My Workspace" meta={`${identity?.name??DEMO_USER.name} · ${live?'Your workspace':'Sample workspace'}`} actions={<Button onClick={()=>store.create('Task')} size="sm"><Plus/> New Task</Button>}/>
 {!live&&<><div className="rounded-xl border border-azure/25 bg-azure/[0.05] p-5"><p className="flex items-center gap-2 text-sm font-semibold"><Sparkles className="size-4 text-azure"/>AI Daily Brief · Sample</p><p className="mt-2 text-sm text-secondary-foreground">{DAILY_BRIEF}</p></div><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{WORKSPACE_KPIS.map(kpi=><StatTile key={kpi.label} {...kpi}/>)}</div></>}
 <div className="grid gap-4 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]"><div className="space-y-4">
 <Panel title="My tasks" action={<Link to="/app/tasks">View all</Link>}><ul className="divide-y divide-border">{open.map(r=><li key={r.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3"><Checkbox aria-label={`Complete ${r.title}`} checked={false} disabled={!store.can('Tasks','Edit')||!canSignOff(store.role)} onCheckedChange={v=>v&&store.save(completeForDisplay(r,today,live))}/><div><ItemButton record={r} className="font-medium"/><p className="text-xs text-muted-foreground">{r.project} · Due {formatAuDate(r.date)}</p></div></li>)}</ul>{!open.length&&<p className="py-4 text-sm text-muted-foreground">No open tasks assigned to you.</p>}<CompletedTasks tasks={tasks}/></Panel>
 <WorkspaceExpansion/>
 <Panel title="Contacts"><div className="divide-y divide-border">{contacts.map(r=><div key={r.id} className="py-3"><ItemButton record={r} className="font-semibold"/><p className="text-xs text-muted-foreground">{r.person} · {r.project}</p><div className="mt-2 flex flex-wrap gap-2">{r.phone&&<><Button asChild size="sm" variant="outline"><a href={contactHref('tel',r.phone)}>Call</a></Button><Button asChild size="sm" variant="outline"><a href={contactHref('sms',r.phone)}>Text</a></Button></>}{r.email&&<Button asChild size="sm" variant="outline"><a href={contactHref('mailto',r.email)}>Email</a></Button>}</div></div>)}</div>{!contacts.length&&<p className="text-sm text-muted-foreground">Contacts are not connected yet.</p>}</Panel>
 <Panel title="My defects" action={<Link to="/app/defects">View all</Link>}>{live?<DefectsEmbedded place="workspace"/>:<><ul className="divide-y divide-border">{records.filter(r=>r.kind==='Defect').map(r=><li key={r.id} className="py-3"><ItemButton record={r}/><p className="text-xs text-muted-foreground">{r.project} · {r.status}</p></li>)}</ul>{!records.some(r=>r.kind==='Defect')&&<p className="text-sm text-muted-foreground">No defect data connected yet.</p>}</>}</Panel>
 </div><div className="space-y-4">{[ ['Projects','Project'],['Recent documents','Document'],['Approvals waiting','Variation'],['Unread communications','Communication'] ].map(([title,kind])=><Panel key={title} title={title}><ul className="divide-y divide-border">{records.filter(r=>r.kind===kind&&(kind!=='Communication'||r.status==='Unread')).map(r=><li key={r.id} className="py-3"><ItemButton record={r} className="block font-medium"/><p className="text-xs text-muted-foreground">{r.status} · {r.project}</p></li>)}</ul>{!records.some(r=>r.kind===kind)&&<p className="text-sm text-muted-foreground">{live?'Not connected yet.':'No records yet.'}</p>}</Panel>)}</div></div></div>;
}
