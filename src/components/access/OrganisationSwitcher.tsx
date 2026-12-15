import { useEffect, useState } from "react";
import { Building2, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { activeOrganisationId, membershipsFromMe, ORGANISATION_CHANGE_EVENT, readLiveSession, selectLiveOrganisation, type ApiMembership, type LiveSession } from "@/lib/services/liveAuth";

/** Reads the signed-in Foresite session after hydration and follows organisation changes. */
export function useLiveSession() {
  const [session, setSession] = useState<LiveSession | null>(null);
  useEffect(() => {
    const read = () => setSession(readLiveSession());
    read();
    window.addEventListener(ORGANISATION_CHANGE_EVENT, read);
    return () => window.removeEventListener(ORGANISATION_CHANGE_EVENT, read);
  }, []);
  return session;
}

const label = (m: ApiMembership) => m.organisation_name || `Organisation ${m.organisation_id}`;

/** Header control: current organisation and role, with a list to switch when there are several. */
export function OrganisationSwitcher() {
  const session = useLiveSession();
  if (!session) return null;
  const list = membershipsFromMe(session.me);
  const activeId = activeOrganisationId(session);
  const active = list.find(m => String(m.organisation_id) === activeId);
  if (!active) return null;
  const summary = <span className="min-w-0 text-left leading-tight"><span className="block max-w-[10rem] truncate text-xs font-medium">{label(active)}</span>{active.role && <span className="block truncate text-[10px] text-muted-foreground">{active.role}</span>}</span>;
  if (list.length < 2) return <div className="hidden items-center gap-2 rounded-md border border-border px-2 py-1 md:flex" aria-label="Current organisation"><Building2 className="size-4 shrink-0 text-muted-foreground" />{summary}</div>;
  return <DropdownMenu>
    <DropdownMenuTrigger asChild><Button variant="outline" size="sm" className="h-10 gap-2 px-2" aria-label={`Organisation: ${label(active)}. Switch organisation`}><Building2 className="size-4 shrink-0" /><span className="hidden md:block">{summary}</span><ChevronDown className="size-3.5 shrink-0" /></Button></DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-64">
      <DropdownMenuLabel>Switch organisation</DropdownMenuLabel><DropdownMenuSeparator />
      {list.map(m => { const id = String(m.organisation_id); return <DropdownMenuItem key={id} onSelect={() => { if (id !== activeId) selectLiveOrganisation(id); }} className="flex items-start gap-2"><Check className={`mt-0.5 size-4 shrink-0 ${id === activeId ? "text-azure" : "invisible"}`} /><span className="min-w-0"><span className="block truncate font-medium">{label(m)}</span>{m.role && <span className="block text-xs text-muted-foreground">{m.role}</span>}</span></DropdownMenuItem>; })}
    </DropdownMenuContent>
  </DropdownMenu>;
}

/** Workspace chooser for people who belong to several organisations. */
export function LiveOrganisationChooser({ onChosen }: { onChosen: () => void }) {
  const session = useLiveSession();
  if (!session) return null;
  const list = membershipsFromMe(session.me);
  if (list.length < 2) return null;
  const activeId = activeOrganisationId(session);
  return <section aria-labelledby="choose-organisation" className="mb-10">
    <h1 id="choose-organisation" className="text-3xl font-semibold">Choose an organisation</h1>
    <p className="mt-3 max-w-2xl text-sm text-muted-foreground">{activeId ? "You belong to more than one organisation. Pick the one you want to work in." : "You belong to more than one organisation. Pick one to continue."}</p>
    <div className="mt-6 grid gap-4 md:grid-cols-3">{list.map(m => { const id = String(m.organisation_id); return <article key={id} className={`rounded-lg border bg-card p-6 ${id === activeId ? "border-azure ring-1 ring-azure" : "border-border"}`}>
      <Building2 className="size-5 text-muted-foreground" /><h2 className="mt-4 text-lg font-semibold">{label(m)}</h2>
      <p className="mt-2 text-sm text-muted-foreground">Role: <span className="font-medium text-foreground">{m.role || "Member"}</span></p>
      <Button className="mt-5 w-full bg-azure text-azure-foreground hover:bg-azure/90" onClick={() => { selectLiveOrganisation(id); onChosen(); }}>{id === activeId ? "Continue" : `Open ${label(m)}`}</Button>
    </article>; })}</div>
  </section>;
}
