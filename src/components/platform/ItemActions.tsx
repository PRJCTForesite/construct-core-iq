import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { ReadDetail } from '@/components/app/WorkflowControls';
import { usePlatform } from './PlatformProvider';
import type { PlatformRecord } from '@/content/platform';
import { contactHref, completedDay, taskSections } from '@/lib/screen-rules';
import { formatAuDate } from '@/lib/form-kit';
export function ContactActions({name,email='',phone='',profile}:{name:string;email?:string;phone?:string;profile?:ReactNode}) {
 return <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="h-auto min-h-11 max-w-full justify-start whitespace-normal px-0 text-left" aria-label={`Contact ${name}`}>{name}</Button></DropdownMenuTrigger><DropdownMenuContent align="start">
 {email&&<DropdownMenuItem asChild><a href={contactHref('mailto',email)}>Email</a></DropdownMenuItem>}
 {phone&&<><DropdownMenuItem asChild><a href={contactHref('sms',phone)}>Text</a></DropdownMenuItem><DropdownMenuItem asChild><a href={contactHref('tel',phone)}>Call</a></DropdownMenuItem></>}
 {profile}{!email&&!phone&&<p className="px-2 py-2 text-xs text-muted-foreground">No contact details shared yet.</p>}
 </DropdownMenuContent></DropdownMenu>;
}
export function ItemButton({record,children,className=''}:{record:PlatformRecord;children?:ReactNode;className?:string}) {
 const store=usePlatform(); const [preview,setPreview]=useState(false);
 if(record.kind==='Project')return <Link to="/app/projects/$projectId" params={{projectId:record.id}} className={`hover:text-azure ${className}`}>{children??record.title}</Link>;
 if(record.kind==='Trade')return <Link to="/app/trades/$tradeId" params={{tradeId:record.id}} className={`hover:text-azure ${className}`}>{children??record.title}</Link>;
 if(record.kind==='Variation'&&record.category!=='Invoice')return <Link to="/app/variations/$recordId" params={{recordId:record.id}} className={`hover:text-azure ${className}`}>{children??record.title}</Link>;
 return <><button type="button" className={`text-left hover:text-azure ${className}`} onClick={()=>record.kind==='Document'?setPreview(true):store.edit(record)}>{children??record.title}</button>
 {record.kind==='Document'&&<ReadDetail title={preview?record.title:null} onClose={()=>setPreview(false)}><div className="grid aspect-[4/3] place-content-center rounded-lg border border-border bg-surface text-center"><p>{record.category} · Revision {record.revision}</p><p className="mt-2 text-xs text-muted-foreground">Sample document preview · no real file attached</p></div><p className="text-sm">{record.notes}</p></ReadDetail>}</>;
}
export function CompletedTasks({tasks}:{tasks:PlatformRecord[]}) {
 const {completed}=taskSections(tasks);
 return <details className="rounded-lg border border-border bg-surface p-4"><summary className="cursor-pointer font-semibold">Completed · {completed.length}</summary><ul className="mt-3 divide-y divide-border">{completed.map(r=><li key={r.id} className="py-3"><ItemButton record={r} className="font-medium"/><p className="mt-1 text-xs text-muted-foreground">Completed {formatAuDate(completedDay(r))||'· date not provided'}</p></li>)}</ul></details>;
}
