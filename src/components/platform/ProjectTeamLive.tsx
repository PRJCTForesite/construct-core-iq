import { ContactActions } from './ItemActions';
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar, Panel } from "@/components/app/primitives";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChoiceCards, Field, FormActions, FormSheet, PersonPicker, Section } from "@/components/forms/FormKit";
import { liveClient, isNoticeError } from "@/lib/services/liveClient";
import { activeMembership, isOutsideRole, ORGANISATION_CHANGE_EVENT, readLiveSession } from "@/lib/services/liveAuth";
import { createProjectTeamApi, placesFull, placesLine, REMOVE_CONFIRM, TEAM_ROLES, TEAM_ROLE_HINTS, type GuestUsage, type TeamMember } from "@/lib/services/projectTeam";

/** Two quiet lines; a small orange dot marks a kind whose places are all used (never red). */
export function PlacesMeter({ usage }: { usage: GuestUsage }) {
  const line = (kind: "Client" | "Trade", value: { used: number; limit: number }) => <p className="flex items-center gap-2 text-xs text-muted-foreground" {...(placesFull(value) ? { "data-full": "true" } : {})}>{placesFull(value) && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-construction" />}<span className={placesFull(value) ? "font-medium text-foreground" : undefined}>{placesLine(kind, value)}</span></p>;
  return <div aria-label="Guest places" className="space-y-1 border-b border-border pb-3">{line("Client", usage.clients)}{line("Trade", usage.trades)}</div>;
}
const initials = (name: string) => name.split(/\s+/).map(part => part[0] ?? "").join("").slice(0, 2).toUpperCase() || "?";

/** The real project team. Builder staff also see the places meter and can add or remove people. */
export function ProjectTeamLive({ projectId }: { projectId: string | number }) {
  // Read from the session itself, so a client or trade is never treated as staff, even for one render.
  const [staff, setStaff] = useState(false);
  const [team, setTeam] = useState<TeamMember[] | null>(null);
  const [usage, setUsage] = useState<GuestUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<TeamMember | null>(null);
  const [people, setPeople] = useState<TeamMember[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [person, setPerson] = useState("");
  const [role, setRole] = useState<string>("Supervisor");
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const refresh = useCallback(() => {
    const api = createProjectTeamApi(liveClient());
    const session = readLiveSession();
    const builderStaff = Boolean(session) && !isOutsideRole(session ? activeMembership(session)?.role : null);
    setStaff(builderStaff);
    api.team(projectId).then(list => { setTeam(list); setError(null); }, cause => setError(cause instanceof Error ? cause.message : "The project team could not be loaded."));
    // The places meter is for builder staff only; clients and trades never ask for it.
    if (builderStaff) api.guestUsage(projectId).then(setUsage, () => setUsage(null)); else setUsage(null);
  }, [projectId]);
  useEffect(() => { window.addEventListener(ORGANISATION_CHANGE_EVENT, refresh); return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, refresh); }, [refresh]);
  useEffect(refresh, [refresh]);
  const fail = (cause: unknown, what: string) => { if (!isNoticeError(cause)) toast.error(`${what}: ${cause instanceof Error ? cause.message : "please try again."}`); };
  async function remove(member: TeamMember) {
    setRemoving(null);
    try { await createProjectTeamApi(liveClient()).remove(projectId, member.userId); toast.success(`${member.name} removed from this project`); }
    catch (cause) { fail(cause, "Not removed"); }
    refresh();
  }
  function openAdd() { setAdding(true); if (!people) createProjectTeamApi(liveClient()).companyPeople().then(setPeople, () => setPeople([])); }
  async function add(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!person) { setTried(true); return; }
    setBusy(true);
    try { await createProjectTeamApi(liveClient()).add(projectId, person, role); toast.success("Added to this project"); setAdding(false); setPerson(""); }
    catch (cause) { fail(cause, "Not added"); }
    finally { setBusy(false); refresh(); }
  }
  const available = (people ?? []).filter(candidate => !(team ?? []).some(member => member.userId === candidate.userId));
  return <Panel title="Project Team" bodyClassName="space-y-3" {...(staff ? { action: <Button size="sm" variant="ghost" onClick={openAdd}>Add person</Button> } : {})}>
    <span id="project-team" />
    {staff && usage && <PlacesMeter usage={usage} />}
    <FormSheet open={adding} locked={busy} onClose={() => { setAdding(false); setTried(false); }} title="Add someone to this project" helper="Pick a person from your company and what they do on this job." onSubmit={add}
      footer={<FormActions onCancel={() => { setAdding(false); setTried(false); }} busy={busy} busyLabel="Adding…" label="Add to project" />}>
      {usage && <div className="rounded-xl border border-border bg-surface p-3"><PlacesMeter usage={usage} /><p className="pt-2 text-xs text-muted-foreground">Clients and trades use a guest place. Your own staff do not.</p></div>}
      <Section title="The essentials">
        <Field label="Person" required hint="Choose who joins this project." detail="Only people already in your company are listed. Invite new people from Users." error={tried && !person ? 'Choose who to add.' : null}>
          {!people ? <div aria-busy="true" aria-label="Loading people" className="space-y-2"><Skeleton className="h-12 w-full rounded-xl" /><Skeleton className="h-12 w-full rounded-xl" /></div>
            : !available.length ? <p className="text-sm text-muted-foreground">Everyone in your company is already on this project. Invite new people from Users.</p>
            : <PersonPicker label="Person" value={available.find(candidate => candidate.userId === person)?.name ?? ''} none={null} addLabel={null} search="Search your company" entries={available.map(candidate => ({ name: candidate.name, sub: candidate.role || candidate.email }))} onChange={name => setPerson(available.find(candidate => candidate.name === name)?.userId ?? '')} />}
        </Field>
        <Field label="Project role" hint="Choose what they do on this project."><ChoiceCards label="Project role" value={role} columns="grid-cols-1 sm:grid-cols-2" options={TEAM_ROLES.map(item => ({ value: item, label: item, hint: TEAM_ROLE_HINTS[item], tone: item === 'Client' || item === 'Trade Contractor' ? 'warn' as const : 'info' as const }))} onChange={setRole} /></Field>
      </Section>
    </FormSheet>
    {error ? <p role="alert" className="text-sm text-muted-foreground">{error}</p> : !team ? <div role="status" aria-label="Loading team" className="space-y-3">{[0, 1, 2].map(row => <div key={row} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3"><Skeleton className="h-8 w-8 rounded-full" /><span className="space-y-1.5"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-20" /></span></div>)}</div> : !team.length ? <p className="text-sm text-muted-foreground">Nobody has been added to this project yet.</p> : team.map(member => <div key={member.userId} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
      <Avatar initials={initials(member.name)} />
      <span className="min-w-0"><ContactActions name={member.name} email={member.email}/><span className="block truncate text-xs text-muted-foreground">{member.role}</span></span>
      {staff && member.guest && <Button size="sm" variant="ghost" className="text-xs" aria-label={`Remove ${member.name} from project`} onClick={() => setRemoving(member)}>Remove from project</Button>}
    </div>)}
    <AlertDialog open={removing !== null} onOpenChange={open => { if (!open) setRemoving(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Remove {removing?.name} from this project?</AlertDialogTitle><AlertDialogDescription>{REMOVE_CONFIRM}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (removing) void remove(removing); }}>Remove from project</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </Panel>;
}
