import { useEffect, useRef, useState } from "react";
import { RecordWalkthrough } from '@/components/app/RecordWalkthrough';
import { toast } from "sonner";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { DOCUMENT_PORTAL_CATEGORIES } from "@/content/client-portal";
import { Textarea } from "@/components/ui/textarea";
import { Choice } from "@/components/app/PermissionControls";
import {
  TASK_STATES,
  DOCUMENT_CATEGORIES,
  PROJECT_NAMES,
  type PlatformRecord,
} from "@/content/platform";
import { usePlatform } from "./PlatformProvider";
import { isLiveKind, liveTaskProject } from '@/lib/services/liveRecordService';
import { clampWeight, weightedProgress, canSignOff } from '@/content/workflow';
import { HealthBadge } from '@/components/app/WorkflowControls';
import { DefectPhoto } from '@/components/app/DefectPhoto';
import { Minus, Plus } from 'lucide-react';
import { useUsers } from '@/components/users/UsersProvider';
import { AssignedPartyPicker } from './AssignedPartyPicker';
import { prepareRecordForSave } from '@/content/record-editing';
import { CommunicationApps } from './CommunicationApps';
import { COMMUNICATION_APPS, communicationDraftLink } from '@/content/communication-apps';
import { clashesForRecord, timeOf } from '@/content/calendar';
import { apiErrorDetail, isApiErrorCode } from '@/lib/api/apiClient';
export function RecordEditor() {
  const { editing, edit, save, records, can, role, liveData, saveError } = usePlatform();
  const { users } = useUsers();
  const [draft, setDraft] = useState<PlatformRecord | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => setDraft(editing), [editing]);
  if (!draft) return null;
  const module = {
    Task: "Tasks",
    Project: "Projects",
    Defect: "Defects",
    Document: "Documents",
    Communication: "Communications",
    Variation: "Financials",
    Client: "Clients",
    Trade: "Trades",
    Event: "Calendar",
  }[draft.kind];
  const update = (key: keyof PlatformRecord, value: string | number | boolean) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));
  // Database mode: only fields stored by the Foresite server are offered, so nothing is silently lost.
  // The first live load is still running: database fields are shown, but no project can be chosen or saved yet.
  const loadingLive = isLiveKind(draft.kind) && liveData.status === 'connecting';
  const inDatabase = isLiveKind(draft.kind) && (loadingLive || liveData.status === 'live' || (liveData.status === 'error' && Boolean(liveData.lastSynced)));
  const liveProjects = records.filter((r) => r.kind === 'Project' && r.remote).map((r) => r.title);
  const needsProject = inDatabase && draft.kind === 'Task' && !liveTaskProject(liveData.status, liveProjects, draft.project).canSave;
  const communicationApp = COMMUNICATION_APPS.find(app => app.name === draft.category);
  const draftLink = communicationApp ? communicationDraftLink(communicationApp.id, communicationApp.type === 'Email' ? draft.email : draft.phone, draft.title, draft.notes) : null;
  const eventClashes = draft.kind === 'Event' ? clashesForRecord(records, draft) : [];
  const saveDetail = apiErrorDetail(saveError);
  const upgradeRequired = isApiErrorCode(saveError, 402, 'upgrade_required');
  const companyPeopleLimit = isApiErrorCode(saveError, 409, 'company_people_limit');
  const input = (key: keyof PlatformRecord, label: string, type = "text") => (
    <label className="grid gap-1.5 text-xs font-medium" key={key}>
      {label}
      <Input
        type={type}
        value={String(draft[key])}
        onChange={(e) => update(key, type === "number" ? Number(e.target.value) : e.target.value)}
      />
    </label>
  );
  const statuses =
    draft.kind === "Task"
      ? TASK_STATES
      : draft.kind === "Defect"
        ? ["Reported", "Assigned", "In Progress", "Rectified", "Awaiting Approval", "Awaiting Inspection", "Awaiting Client Review", "Rejected", ...(canSignOff(role) ? ['Closed'] : [])]
        : draft.kind === "Variation"
          ? ["Draft", "Awaiting approval", "Approved", "Sent", "Overdue", "Paid"]
          : [
              "Active",
              "Pending",
              "Current",
              "Awaiting approval",
              "Completed",
              "Archived",
              "Read",
              "Unread",
            ];
  return (
    <Dialog open={Boolean(editing)} onOpenChange={(v) => !v && edit(null)}>
      <DialogContent data-record-form-dialog className="max-h-[85vh] max-w-[calc(100vw-1rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {draft.kind === 'Communication' ? records.some(r => r.id === draft.id) ? 'Edit Communication' : 'Add Communication' : `${records.some(r => r.id === draft.id) ? 'Edit' : 'New'} ${draft.kind.toLowerCase()}`}
          </DialogTitle>
        </DialogHeader>
        <form
          ref={formRef}
          className="min-w-0 space-y-4 [&_label]:min-w-0"
          onSubmit={(e) => {
            e.preventDefault();
            if (!draft.title.trim()) return;
            if (!can(module, records.some((r) => r.id === draft.id) ? "Edit" : "Create")) {
              toast.error("Access restricted in this role preview");
              return;
            }
            save(prepareRecordForSave(draft));
            if (!inDatabase) toast.success(`${draft.kind} saved in demonstration`);
          }}
        >
          {saveError && saveDetail && (upgradeRequired || companyPeopleLimit) && <div role="alert" className={upgradeRequired ? 'space-y-2 rounded-md border border-azure/30 bg-azure/5 p-3 text-sm' : 'rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive'}>
            {upgradeRequired ? <>
              {saveDetail.label && <p className="font-semibold text-foreground">{saveDetail.label}</p>}
              {saveDetail.description && <p className="text-secondary-foreground">{saveDetail.description}</p>}
              {saveDetail.message && <p className="text-muted-foreground">{saveDetail.message}</p>}
              <Button type="button" variant="outline" size="sm" disabled>Subscribe (coming soon)</Button>
            </> : <p>{saveDetail.message ?? saveError.message}</p>}
          </div>}
          {draft.kind === 'Communication' && <CommunicationApps value={draft.category} onSelect={app => update('category', app.name)} />}
          {input("title", draft.kind === 'Communication' ? 'Subject / title' : 'Title / name')}
          {inDatabase && <p role="note" className="rounded-md border border-azure/30 bg-azure/5 px-3 py-2 text-xs text-muted-foreground">Saved to your Foresite database. Only the fields your database stores are shown here.</p>}
          {draft.kind === 'Communication' && <div className="space-y-4">
            {communicationApp?.type === 'Email' ? input('email', 'Recipient email', 'email') : communicationApp && ['sms', 'whatsapp', 'call'].includes(communicationApp.id) ? input('phone', 'Recipient phone (international format)', 'tel') : input('responsible', 'Recipient / participants')}
            <p className="text-xs text-muted-foreground">Personal account syncing is not connected. Saving logs this communication for the session; it does not send a message.</p>
            {communicationApp?.mode === 'setup' && <p className="border-l-2 border-construction pl-3 text-xs text-muted-foreground">{communicationApp.name} requires verified Foresite sign-in and secure personal account storage before it can be linked.</p>}
          </div>}
          {draft.kind === 'Defect' && <><DefectPhoto title={draft.title} className="h-40 rounded-lg"/><HealthBadge status={draft.status} severity={draft.category}/></>}
          <div className="grid grid-cols-2 gap-3">
            {draft.kind !== 'Project' && <label className="grid gap-1.5 text-xs">
              Project
              {loadingLive ? <Input aria-label="Project" aria-busy="true" disabled readOnly value="Loading projects…" /> : <Choice
                label="Project"
                value={draft.project}
                options={inDatabase ? [...new Set([...liveProjects, ...(draft.project && records.some((r) => r.id === draft.id) ? [draft.project] : [])])] : [
                  ...new Set([
                    ...PROJECT_NAMES,
                    ...records.filter((r) => r.kind === "Project").map((r) => r.title),
                    draft.project,
                  ]),
                ]}
                onChange={(v) => update("project", v)}
              />}
              {needsProject && <span role="status" className="text-muted-foreground">{loadingLive ? 'Loading your projects…' : liveProjects.length ? 'Choose a project to save this task.' : 'Add a project first, then create its tasks.'}</span>}
            </label>}
            <label className="grid gap-1.5 text-xs">
              Status
              <Choice
                label="Status"
                value={draft.status}
                options={[...new Set([...statuses, draft.status])]}
                onChange={(v) => update("status", v)}
              />
            </label>
            {inDatabase && draft.kind === 'Project' ? null : ['Task','Defect'].includes(draft.kind) ? <label className="grid gap-1.5 text-xs">Assign user, trade or supervisor<Choice label="Assign user, trade or supervisor" value={draft.person} options={[...new Set([draft.person,'Unassigned',...users.filter(u=>!['Client','Guest'].includes(u.role)).map(u=>u.name),...records.filter(r=>r.kind==='Trade').map(r=>r.title)])]} onChange={v=>update('person',v)}/></label> : <AssignedPartyPicker value={draft.person} onChange={v=>update('person',v)} />}
            {input("date", inDatabase ? (draft.kind === 'Project' ? 'Expected completion' : 'Due date') : "Date", "date")}
            {inDatabase && draft.kind === 'Task' && <label className="grid gap-1.5 text-xs">Priority<Choice label="Priority" value={draft.priority || 'Medium'} options={[...new Set(['Low', 'Medium', 'High', 'Critical', ...(draft.priority ? [draft.priority] : [])])]} onChange={(v) => update('priority', v)} /></label>}
            {inDatabase && draft.kind === 'Project' && <>{input('startDate', 'Start date', 'date')}<label className="grid gap-1.5 text-xs font-medium">Completion (%)<Input aria-describedby="completion-source" readOnly disabled value={String(draft.progress)} /><span id="completion-source" className="font-normal text-muted-foreground">Worked out from this project's tasks.</span></label></>}
          </div>
          {inDatabase && draft.kind === 'Project' && <label className="grid gap-1.5 text-xs font-medium">Site address<Input value={draft.address ?? ''} onChange={(e) => update('address', e.target.value)} /></label>}
          {draft.kind === "Task" && (
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-2"><label className="grid gap-1.5 text-xs font-medium">Weight (%)<div className="flex gap-2"><Button type="button" variant="outline" size="icon" aria-label="Decrease weight" disabled={!can('Tasks','Edit')} onClick={()=>{const next={...draft,weight:clampWeight(draft.weight-1)};setDraft(next);if(records.some(r=>r.id===draft.id))save(next,true)}}><Minus/></Button><Input type="number" min={0} max={100} aria-label="Weight (%)" value={draft.weight} disabled={!can('Tasks','Edit')} onChange={e=>{const next={...draft,weight:clampWeight(Number(e.target.value))};setDraft(next);if(records.some(r=>r.id===draft.id))save(next,true)}}/><Button type="button" variant="outline" size="icon" aria-label="Increase weight" disabled={!can('Tasks','Edit')} onClick={()=>{const next={...draft,weight:clampWeight(draft.weight+1)};setDraft(next);if(records.some(r=>r.id===draft.id))save(next,true)}}><Plus/></Button></div></label><p className="text-xs text-muted-foreground">Project weighted progress: {weightedProgress([...records.filter(r=>r.kind==='Task'&&r.project===draft.project&&r.id!==draft.id),draft])}%</p></div>
              {!inDatabase && <>
              {input("progress", "Progress (%)", "number")}
              {input("dependencies", "Dependencies")}
              {input("responsible", "Responsible parties")}
              {input("notified", "Notified parties")}
              </>}
            </div>
          )}
          {["Client", "Trade"].includes(draft.kind) && (
            <div className="grid grid-cols-2 gap-3">
              {input("email", "Email", "email")}
              {input("phone", "Phone")}
              {draft.kind === "Trade" && (
                <>
                  {input("category", "Trade type")}
                  {input("insurance", "Insurance expiry", "date")}
                  {input("licence", "Licence expiry", "date")}
                  {input("induction", "Induction")}
                </>
              )}
            </div>
          )}
          {["Variation", "Project"].includes(draft.kind) &&
            input("amount", "Amount (AUD)", "number")}
          {draft.kind === "Document" && (
            <>
              <div className="relative"><Choice
                label="Category"
                value={draft.category}
                options={DOCUMENT_CATEGORIES}
                onChange={(v) => update("category", v)}
              /></div>
              {input("revision", "Current revision")}
              {input("tags", "Tags")}
              <label className="flex items-center justify-between text-sm">
                Share With Client
                <Switch
                  aria-label="Share With Client"
                  checked={draft.shareWithClient === true}
                  onCheckedChange={(v) => update("shareWithClient", v)}
                />
              </label>
              {draft.shareWithClient && (
                <div className="relative"><Choice
                  label="Client document category"
                  value={draft.portalCategory || "Drawings"}
                  options={DOCUMENT_PORTAL_CATEGORIES}
                  onChange={(v) => update("portalCategory", v)}
                /></div>
              )}
            </>
          )}
          {draft.kind === "Event" && <div className="space-y-4 rounded-xl border border-border bg-surface/50 p-3">
            <div className="relative"><Choice
              label="Event type"
              value={draft.category}
              options={[
                "Meeting",
                "Inspection",
                "Task Due Date",
                "Trade Booking",
                "Delivery",
                "Permit Expiration",
                "Call",
                "Message",
                "Email",
              ]}
              onChange={(v) => update("category", v)}
            /></div>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1.5 text-xs font-medium">Start time<Input aria-label="Start time" type="time" value={draft.time ?? timeOf(draft)} onChange={event => update('time', event.target.value)} /></label>
              <label className="grid gap-1.5 text-xs font-medium">End time <span className="font-normal text-muted-foreground">(optional)</span><Input aria-label="End time" type="time" value={draft.endTime ?? ''} onChange={event => update('endTime', event.target.value)} /></label>
            </div>
            {draft.category === 'Call' && input('phone', 'Phone number for Call action', 'tel')}
            {draft.category === 'Meeting' && <label className="grid gap-1.5 text-xs font-medium">Meeting link <span className="font-normal text-muted-foreground">(HTTPS)</span><Input aria-label="Meeting link" type="url" placeholder="https://…" value={draft.meetingUrl ?? ''} onChange={event => update('meetingUrl', event.target.value)} /><span className="font-normal text-muted-foreground">A valid saved link adds a Join button to Up next.</span></label>}
            {['Inspection', 'Trade Booking', 'Delivery'].includes(draft.category) && <div className="space-y-3 border-t border-border pt-3">
              <label className="flex items-center justify-between gap-3 text-sm"><span><span className="block font-medium">Outdoor work</span><span className="block text-xs font-normal text-muted-foreground">Show a weather or site-condition note with this item.</span></span><Switch aria-label="Outdoor work" checked={draft.outdoor === true} onCheckedChange={value => update('outdoor', value)} /></label>
              {draft.outdoor === true && <label className="grid gap-1.5 text-xs font-medium">Weather / site-condition note<Textarea aria-label="Weather / site-condition note" placeholder="e.g. Strong winds possible · review the lifting plan." value={draft.weatherNote ?? ''} onChange={event => update('weatherNote', event.target.value)} /><span className="font-normal text-muted-foreground">Manual planning note, not a live weather forecast.</span></label>}
            </div>}
            {eventClashes.length > 0 && <div role="alert" className="flex gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs"><span className="font-semibold text-destructive">Time clash</span><span className="text-muted-foreground">{draft.person || 'This person'} is already booked for {eventClashes.map(record => record.title).join(', ')} at {timeOf(draft)}. You can still save, or change the time or assigned person.</span></div>}
          </div>}
          {!(inDatabase && draft.kind === 'Project') && <label className="grid gap-1.5 text-xs">
            {draft.kind === 'Communication' ? 'Message / communication details' : inDatabase ? 'Description' : 'Notes'}
            <Textarea value={draft.notes} onChange={(e) => update("notes", e.target.value)} />
          </label>}
          <div className="flex flex-wrap justify-end gap-2">
            {draft.kind === 'Communication' && communicationApp && !['record', 'setup'].includes(communicationApp.mode) && <Button type="button" variant="outline" disabled={!draftLink} onClick={() => { if (!draftLink) return; window.open(draftLink, '_blank', 'noopener,noreferrer'); }}>Open {communicationApp.name}</Button>}
            <Button type="button" variant="outline" onClick={() => edit(null)}>
              Cancel
            </Button>
            <Button
              disabled={(inDatabase && liveData.saving) || loadingLive || needsProject || !can(module, records.some((r) => r.id === draft.id) ? "Edit" : "Create")}
              type="submit"
            >
              {draft.kind === 'Communication' ? 'Save Communication' : inDatabase && liveData.saving ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </form>
        <RecordWalkthrough key={`${draft.kind}:${draft.id}`} formRef={formRef} kind={draft.kind} scanKey={`${draft.kind}:${draft.category}:${draft.shareWithClient}:${draft.outdoor}`} />
      </DialogContent>
    </Dialog>
  );
}
