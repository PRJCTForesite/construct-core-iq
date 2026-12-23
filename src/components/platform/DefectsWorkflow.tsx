import { getRouteApi } from '@tanstack/react-router';
import { useLiveIdentity } from '@/components/access/OrganisationSwitcher';
import { Button } from '@/components/ui/button';
import { Choice } from '@/components/app/PermissionControls';
import { Openable, HealthBadge } from '@/components/app/WorkflowControls';
import { DefectPhoto } from '@/components/app/DefectPhoto';
import { canSignOff } from '@/content/workflow';
import { DEFECT_FILTERS, matchesDefect, awaitsSignOff, SAMPLE_DAY } from '@/lib/screen-rules';
import { isoDay } from '@/lib/dashboard-live';
import { formatAuDate } from '@/lib/form-kit';
import { usePlatform } from './PlatformProvider';
import { ModuleFrame, Filters } from './ModuleFrame';
import { DefectsLive, type DefectFilters } from './DefectsLive';
import { summaryKeyFromLabel, SUMMARY_BOXES, STATUS_FILTERS } from '@/lib/services/defects';
const route=getRouteApi('/app/defects');
/** Live mode: filters live in the page address so a filtered list or an open defect can be linked to. */
function DefectsLivePage(){
 const store=usePlatform();const search=route.useSearch();const navigate=route.useNavigate();
 const projects=store.records.flatMap(r=>r.kind==='Project'&&r.remote?[{id:String(r.remote.id),name:r.title}]:[]);
 const filters:DefectFilters={project:projects.find(p=>p.name===search.project)?.id??'',status:STATUS_FILTERS.some(s=>s.value===search.status)?search.status??'':'',mine:search.mine==='1',box:summaryKeyFromLabel(search.filter),open:search.defect??null};
 return <DefectsLive filters={filters} onFilters={next=>navigate({search:prev=>({...prev,project:projects.find(p=>p.id===next.project)?.name,status:next.status||undefined,mine:next.mine?'1':undefined,filter:SUMMARY_BOXES.find(b=>b.key===next.box)?.label,defect:next.open??undefined})})}/>;
}
export function DefectsWorkflow(){const identity=useLiveIdentity();return identity!==null?<DefectsLivePage/>:<DefectsSample/>;}
function DefectsSample(){
 const store=usePlatform();const identity=useLiveIdentity();const live=identity!==null;const today=live?isoDay(new Date()):SAMPLE_DAY;
 const search=route.useSearch();const navigate=route.useNavigate();const q=search.q??'';const project=search.project??'All projects';const state=search.status??'All statuses';const filter=search.filter??'';
 const all=live?[]:store.records.filter(r=>r.kind==='Defect');
 const rows=all.filter(r=>(project==='All projects'||r.project===project)&&(state==='All statuses'||r.status===state)&&(!filter||matchesDefect(r,filter,today))&&`${r.title} ${r.person} ${r.notes}`.toLowerCase().includes(q.toLowerCase()));
 return <ModuleFrame title="Defects" meta={`${all.filter(r=>r.status!=='Closed').length} open · across your projects`} {...(!live?{kind:'Defect' as const}:{})}>
 <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">{DEFECT_FILTERS.map(label=><Button key={label} variant="outline" className="h-auto flex-col items-start whitespace-normal p-4 text-left" aria-pressed={filter===label} onClick={()=>navigate({search:prev=>({...prev,filter:filter===label?undefined:label})})}><span className="text-xs text-muted-foreground">{label}</span><span className="text-2xl font-semibold">{all.filter(r=>matchesDefect(r,label,today)).length}</span></Button>)}</div>
 <Filters search={q} setSearch={q=>navigate({search:prev=>({...prev,q:q||undefined})})} project={project} setProject={project=>navigate({search:prev=>({...prev,project:project==='All projects'?undefined:project})})} extra={<Choice label="Defect status" value={state} options={['All statuses',...new Set(all.map(r=>r.status))]} onChange={status=>navigate({search:prev=>({...prev,status:status==='All statuses'?undefined:status})})}/>}/>
 {filter&&<Button variant="ghost" onClick={()=>navigate({search:prev=>({...prev,filter:undefined})})}>Clear summary filter</Button>}
 {[...new Set(rows.map(r=>r.project))].map(name=><details key={name} open className="rounded-xl border border-border bg-card p-4"><summary className="cursor-pointer font-semibold">{name||'No project'} · {rows.filter(r=>r.project===name).length}</summary><div className="mt-4 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{rows.filter(r=>r.project===name).map(r=><Openable key={r.id} label={`Open ${r.title}`} onOpen={()=>store.edit(r)} className="overflow-hidden rounded-lg border border-border bg-card shadow-panel"><DefectPhoto title={r.title} src={r.photo} className="h-32"/><div className="space-y-2 p-3"><HealthBadge status={r.status} severity={r.category}/><h3 className="font-semibold">{r.title}</h3><p className="text-xs text-muted-foreground">{r.status} · {r.location} · {r.person}</p><p className="text-sm">{r.notes}</p><p className="text-xs text-muted-foreground">Due {formatAuDate(r.date)||'not set'}</p>{store.can('Defects','Edit')&&r.status!=='Closed'&&<div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" onClick={()=>store.edit(r)}>Details</Button><Button size="sm" variant="outline" onClick={()=>store.save({...r,status:'Awaiting Inspection'})}>Request inspection</Button>{canSignOff(store.role)&&awaitsSignOff(r)&&<Button size="sm" onClick={()=>store.save({...r,status:'Closed'})}>Approve fix</Button>}</div>}</div></Openable>)}</div></details>)}
 {!rows.length&&<p className="py-8 text-sm text-muted-foreground">{live?'Defects are not connected yet. Your builder’s defect records will appear here when available.':'No matching defects.'}</p>}
 </ModuleFrame>;
}
