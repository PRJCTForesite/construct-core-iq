import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Avatar, Panel } from "@/components/app/primitives";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { liveClient, isNoticeError } from "@/lib/services/liveClient";
import { activeMembership, isOutsideRole, ORGANISATION_CHANGE_EVENT, readLiveSession } from "@/lib/services/liveAuth";
import { createProjectTeamApi, placesFull, placesLine, REMOVE_CONFIRM, TEAM_ROLES, type GuestUsage, type TeamMember } from "@/lib/services/projectTeam";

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
    if (!person || busy) return;
    setBusy(true);
    try { await createProjectTeamApi(liveClient()).add(projectId, person, role); toast.success("Added to this project"); setAdding(false); setPerson(""); }
    catch (cause) { fail(cause, "Not added"); }
    finally { setBusy(false); refresh(); }
  }
  const available = (people ?? []).filter(candidate => !(team ?? []).some(member => member.userId === candidate.userId));
  return <Panel title="Project Team" bodyClassName="space-y-3" {...(staff ? { action: <Button size="sm" variant="ghost" onClick={openAdd}>Add person</Button> } : {})}>
    <span id="project-team" />
    {staff && usage && <PlacesMeter usage={usage} />}
    {adding && <form onSubmit={add} className="space-y-2 rounded-md border border-border p-3">
      <Select value={person} onValueChange={setPerson}><SelectTrigger aria-label="Person"><SelectValue placeholder={people ? available.length ? "Choose a person" : "Everyone is already on this project" : "Loading people…"} /></SelectTrigger><SelectContent>{available.map(candidate => <SelectItem key={candidate.userId} value={candidate.userId}>{candidate.name}</SelectItem>)}</SelectContent></Select>
      <Select value={role} onValueChange={setRole}><SelectTrigger aria-label="Project role"><SelectValue /></SelectTrigger><SelectContent>{TEAM_ROLES.map(item => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select>
      <div className="flex gap-2"><Button type="submit" size="sm" disabled={!person || busy}>{busy ? "Adding…" : "Add to project"}</Button><Button type="button" size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button></div>
    </form>}
    {error ? <p role="alert" className="text-sm text-muted-foreground">{error}</p> : !team ? <p role="status" className="text-sm text-muted-foreground">Loading team…</p> : !team.length ? <p className="text-sm text-muted-foreground">Nobody has been added to this project yet.</p> : team.map(member => <div key={member.userId} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
      <Avatar initials={initials(member.name)} />
      <span className="min-w-0"><span className="block truncate text-sm font-medium text-foreground">{member.name}</span><span className="block truncate text-xs text-muted-foreground">{member.role}</span></span>
      {staff && member.guest && <Button size="sm" variant="ghost" className="text-xs" aria-label={`Remove ${member.name} from project`} onClick={() => setRemoving(member)}>Remove from project</Button>}
    </div>)}
    <AlertDialog open={removing !== null} onOpenChange={open => { if (!open) setRemoving(null); }}><AlertDialogContent>
      <AlertDialogHeader><AlertDialogTitle>Remove {removing?.name} from this project?</AlertDialogTitle><AlertDialogDescription>{REMOVE_CONFIRM}</AlertDialogDescription></AlertDialogHeader>
      <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => { if (removing) void remove(removing); }}>Remove from project</AlertDialogAction></AlertDialogFooter>
    </AlertDialogContent></AlertDialog>
  </Panel>;
}
