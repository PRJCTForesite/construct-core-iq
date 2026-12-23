import { useLiveIdentity } from '@/components/access/OrganisationSwitcher';
import { DefectsEmbedded } from '@/components/platform/DefectsLive';
import { DocumentBrowser, Openable, HealthBadge, ReadDetail } from '@/components/app/WorkflowControls';
import { DefectPhoto } from '@/components/app/DefectPhoto';
import { useEffect, useState, type ReactNode } from "react";
import {
  Check,
  ArrowRight,
  Bell,
  FileText,
  MessageSquare,
  Settings2,
  Plus,
  Paperclip,
  Send,
  ShieldCheck,
  X,
  CalendarDays,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Choice } from "@/components/app/PermissionControls";
import { Avatar, Meter, Pill } from "@/components/app/primitives";
import { usePlatform } from "@/components/platform/PlatformProvider";
import { makeRecord, money } from "@/content/platform";
import { usePortal } from "./PortalProvider";
import { TemplateEditor } from "./TemplateEditor";
import {
  CONTACTS,
  PHOTO_AREAS,
  HEALTH,
  weightedCompletion,
  portalCan,
  healthStatus,
  sharedClientDocuments,
  clientFinancialSummary,
  suggestionDecision,
  type Approval,
  type WidgetId,
  type BuilderUpdate,
} from "@/content/client-portal";
import homePhoto from "@/assets/client-home-progress.jpg";
import kitchenPhoto from "@/assets/client-kitchen-progress.jpg";
import bathroomPhoto from "@/assets/client-bathroom-progress.jpg";

const PHOTOS = [
  {
    id: "external",
    src: homePhoto,
    title: "Lock-up complete",
    area: "External",
    date: "2026-11-05",
  },
  {
    id: "kitchen",
    src: kitchenPhoto,
    title: "Kitchen joinery installed",
    area: "Kitchen",
    date: "2026-11-04",
  },
  {
    id: "bathroom",
    src: bathroomPhoto,
    title: "Bathroom tiling complete",
    area: "Bathroom",
    date: "2026-11-03",
  },
];
type View =
  | "Dashboard"
  | "Approvals"
  | "Updates"
  | "Photos"
  | "Documents"
  | "Financials"
  | "Defects"
  | "Messages"
  | "Contacts"
  | "Configuration";
function Widget({
  title,
  action,
  children,
  wide = false,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <section
      className={`min-w-0 rounded-lg border border-border bg-card ${wide ? "lg:col-span-2" : ""}`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
const stamp = () => "5 Nov 2026";

export function ClientPortal() {
  const platform = usePlatform();
  const live = useLiveIdentity() !== null;
  const portal = usePortal();
  const projects = platform.records.filter((r) => r.kind === "Project");
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [readDetail, setReadDetail] = useState<{title:string; body:ReactNode}|null>(null);
  const [view, setView] = useState<View>("Dashboard");
  const [approval, setApproval] = useState<Approval | null>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [healthOpen, setHealthOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [photoArea, setPhotoArea] = useState("All Photos");
  const [photoOrder, setPhotoOrder] = useState("Newest First");
  const [photo, setPhoto] = useState<(typeof PHOTOS)[number] | null>(null);
  const [documentId, setDocumentId] = useState<string | null>(null);
  const [documentCategory, setDocumentCategory] = useState("All categories");
  const [message, setMessage] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [suggestionOpen, setSuggestionOpen] = useState(false);
  const [suggestionTitle, setSuggestionTitle] = useState("");
  const [suggestionArea, setSuggestionArea] = useState("Bathroom");
  const [suggestionDescription, setSuggestionDescription] = useState("");
  const [suggestionFiles, setSuggestionFiles] = useState<string[]>([]);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [updateDraft, setUpdateDraft] = useState({
    completed: "",
    upcoming: "",
    risks: "",
    approvals: "",
    photos: [] as string[],
  });
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const project = projects.find((p) => p.id === projectId);
  // Real projects arrive after the page opens: keep a valid choice when the list changes.
  const firstProjectId = projects[0]?.id ?? "";
  useEffect(() => { if (!project && firstProjectId) setProjectId(firstProjectId); }, [project, firstProjectId]);
  const config = portal.getProject(projectId);
  const template = portal.templates.find((t) => t.id === config.templateId) ?? portal.templates[0];
  const allowed = (action: Parameters<typeof portalCan>[1]) => portalCan(platform.role, action);
  const configure = allowed("Configure");
  const documents = sharedClientDocuments(platform.records, project?.title ?? "");
  const selectedDocument = documents.find((d) => d.id === documentId);
  const linkedVariation = platform.records.find(
    (r) => r.kind === "Variation" && r.category === "Variation" && r.project === project?.title,
  );
  const variationApproval: Approval | undefined = linkedVariation
    ? {
        id: linkedVariation.id,
        recordId: linkedVariation.id,
        title: linkedVariation.title,
        category: "Outstanding Variations",
        detail: "Client variation: revised kitchen splashback selection and installation.",
        amount: linkedVariation.amount,
        status:
          linkedVariation.status === "Approved"
            ? "Approved"
            : linkedVariation.status === "Rejected"
              ? "Rejected"
              : "Requires Action",
      }
    : undefined;
  const approvals = [...(variationApproval ? [variationApproval] : []), ...config.approvals];
  const pending = approvals.filter((a) => a.status === "Requires Action");
  const unread = config.notifications.filter((n) => !n.read).length;
  const totalProgress = weightedCompletion(config.stages);
  const averageHealth = Math.round(HEALTH.reduce((sum, h) => sum + h.score, 0) / HEALTH.length);
  const financials = clientFinancialSummary({
    contractValue: 1240000,
    approvedVariations:
      12600 + (linkedVariation?.status === "Approved" ? linkedVariation.amount : 0),
    pendingVariations:
      linkedVariation && !["Approved", "Rejected"].includes(linkedVariation.status)
        ? linkedVariation.amount
        : 0,
    amountPaid: 980000,
    amountOutstanding:
      272600 + (linkedVariation?.status === "Approved" ? linkedVariation.amount : 0),
  });
  const notify = (title: string) =>
    portal.updateProject(projectId, (p) => ({
      ...p,
      notifications: [
        { id: crypto.randomUUID(), title, date: stamp(), read: false },
        ...p.notifications,
      ],
    }));
  const navigate = (next: View) => setView(next);
  if (!allowed("View"))
    return (
      <div className="py-16 text-center">
        <ShieldCheck className="mx-auto mb-4 h-8 w-8 text-muted-foreground" />
        <h1 className="text-xl font-semibold">Access Restricted</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Client Portal is available in the Client, Owner, Administrator and Project Manager
          previews.
        </p>
      </div>
    );
  if (!project) return live ? <section className="space-y-5"><h2 className="font-semibold">Project defects</h2><DefectsEmbedded place="client" /></section> : <p>No client project available.</p>;

  function decide(status: "Approved" | "Rejected") {
    if (!approval || !allowed(status === "Approved" ? "Approve" : "Reject")) return;
    if (approval.recordId) {
      const r = platform.records.find((r) => r.id === approval.recordId);
      if (r)
        platform.save({
          ...r,
          status: r.kind === "Defect" ? (status === "Approved" ? "Closed" : "In Progress") : status,
        });
    } else
      portal.updateProject(projectId, (p) => ({
        ...p,
        approvals: p.approvals.map((a) => (a.id === approval.id ? { ...a, status } : a)),
      }));
    if (decisionNote.trim())
      portal.updateProject(projectId, (p) => ({
        ...p,
        messages: [
          ...p.messages,
          {
            id: crypto.randomUUID(),
            author: platform.role === "Client" ? "Sarah Mitchell" : "Subscriber",
            text: `${approval.title} — ${status}: ${decisionNote}`,
            files: [],
            date: stamp(),
          },
        ],
      }));
    notify(
      `${approval.category === "Outstanding Variations" ? "Variation" : "Approval"} ${status.toLowerCase()}: ${approval.title}`,
    );
    setApproval(null);
    setDecisionNote("");
    toast.success(`Decision recorded: ${status.toLowerCase()} (demo)`);
  }
  const viewButton = (label: string, next: View) => (
    <Button size="sm" variant="ghost" className="text-azure" onClick={() => navigate(next)}>
      {label}
      <ChevronRight className="h-4 w-4" />
    </Button>
  );
  const photoGrid = (limit?: number) => {
    const items = PHOTOS.filter((p) => photoArea === "All Photos" || p.area === photoArea).sort(
      (a, b) =>
        photoOrder === "Newest First" ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date),
    );
    return (
      <>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.slice(0, limit ?? items.length).map((p) => (
            <Button
              key={p.id}
              variant="ghost"
              aria-label={`Open photo ${p.title}`}
              className="block h-auto min-w-0 overflow-hidden rounded-lg border border-border p-0 text-left"
              onClick={() => setPhoto(p)}
            >
              <img
                src={p.src}
                alt={p.title}
                width={1024}
                height={768}
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
              <span className="block whitespace-normal p-3">
                <span className="block text-sm font-medium">{p.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {p.area} · {p.date}
                </span>
              </span>
            </Button>
          ))}
        </div>
        {items.length === 0 && (
          <p className="py-8 text-sm text-muted-foreground">No photos shared for this area yet.</p>
        )}
      </>
    );
  };
  const approvalList = (all = false) => (
    <div className="divide-y divide-border">
      {(all ? approvals : pending).map((a) => (
        <Openable label={`Review ${a.title}`} onOpen={()=>{setApproval(a);setDecisionNote('')}}
          className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0 last:pb-0"
          key={a.id}
        >
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{a.category}</p>
            <h3 className="mt-1 text-sm font-semibold">{a.title}</h3>
            {a.amount !== undefined && <p className="mt-1 text-sm">{money(a.amount)}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2"><HealthBadge status={a.status==='Requires Action'?'Awaiting Approval':a.status}/>
            <Pill
              tone={
                a.status === "Requires Action"
                  ? "warn"
                  : a.status === "Approved"
                    ? "good"
                    : a.status === "Rejected"
                      ? "bad"
                      : "muted"
              }
            >
              {a.status}
            </Pill>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setApproval(a);
                setDecisionNote("");
              }}
            >
              Review
            </Button>
          </div>
        </Openable>
      ))}
      {!pending.length && !all && (
        <p className="text-sm text-muted-foreground">All caught up. No decisions required.</p>
      )}
    </div>
  );
  const updateContent = (u: BuilderUpdate) => (
    <article key={u.id}>
      <p className="mb-4 text-xs text-muted-foreground">
        {u.author} · {u.date}
      </p>
      <div className="grid gap-5 sm:grid-cols-2">
        {[
          ["Completed This Period", u.completed],
          ["Upcoming Works", u.upcoming],
          ["Risks / Delays", u.risks],
          ["Approvals Required", u.approvals],
        ].map(([label, text]) => (
          <div key={label}>
            <h3 className="text-xs font-semibold uppercase text-muted-foreground">{label}</h3>
            <p className="mt-2 text-sm leading-relaxed">{text}</p>
          </div>
        ))}
      </div>
      <h3 className="mb-3 mt-5 text-xs font-semibold uppercase text-muted-foreground">
        Attached Photos
      </h3>
      <div className="flex flex-wrap gap-3">
        {PHOTOS.filter((p) => u.photos.includes(p.id)).map((p) => (
          <Button
            key={p.id}
            aria-label={`Update photo ${p.title}`}
            variant="ghost"
            className="h-auto w-24 overflow-hidden p-0"
            onClick={() => setPhoto(p)}
          >
            <img
              src={p.src}
              width={120}
              height={90}
              alt={p.title}
              loading="lazy"
              className="aspect-[4/3] w-full object-cover"
            />
          </Button>
        ))}
        {!u.photos.length && <p className="text-sm text-muted-foreground">No photos attached.</p>}
      </div>
    </article>
  );
  const financialContent = () => (
    <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
      {[
        ["Contract Value", financials.contractValue],
        ["Approved Variations", financials.approvedVariations],
        ["Pending Variations", financials.pendingVariations],
        ["Amount Paid", financials.amountPaid],
        ["Amount Outstanding", financials.amountOutstanding],
      ].map(([label, amount]) => (
        <div key={label} className="border-b border-border pb-4">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-2 text-xl font-semibold tabular-nums">{money(Number(amount))}</dd>
        </div>
      ))}
    </dl>
  );
  const contactsContent = () => (
    <div className="grid gap-4 sm:grid-cols-2">
      {CONTACTS.filter((c) => config.contacts.includes(c.role)).map((c) => (
        <div key={c.role} className="flex items-start gap-3">
          <Avatar initials={c.initials} />
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{c.role}</p>
            <p className="mt-1 text-sm font-medium">{c.name}</p>
            <p className="mt-1 break-all text-xs text-muted-foreground">{c.email}</p>
            <Button
              variant="link"
              className="h-auto p-0 text-azure"
              onClick={() => {
                setMessage(`Hi ${c.name}, `);
                navigate("Messages");
              }}
            >
              Message
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
  const documentsContent = () => <DocumentBrowser items={documents.filter(d=>documentCategory==='All categories'||(d.portalCategory??d.category)===documentCategory).map(d=>({id:d.id,title:d.title,category:d.portalCategory??d.category,date:d.date,owner:d.person,size:d.fileSize}))} onOpen={setDocumentId}/>;
  const officialDefects = platform.records.filter(
    (r) => r.kind === "Defect" && r.project === project.title,
  );
  const defectStatus = (s: string) =>
    ["Rectified", "Awaiting Approval"].includes(s)
      ? "Awaiting Review"
      : ["Closed", "Completed"].includes(s)
        ? "Closed"
        : s === "In Progress"
          ? "In Progress"
          : "Open";
  const liveProject = project?.remote ? { projectId: project.remote.id } : {};
  const defectContent = () => live ? <DefectsEmbedded place="client" compact {...liveProject} /> : (
    <div className="space-y-4">
      {officialDefects.map((d) => (
        <Openable label={`Open ${d.title}`} onOpen={()=>setReadDetail({title:d.title,body:<><DefectPhoto title={d.title} className="h-48 rounded-lg"/><HealthBadge status={d.status}/><p className="text-sm">{d.project} · {d.person} · {d.date}</p><p className="text-sm">{defectStatus(d.status)}</p></>})}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"
          key={d.id}
        ><DefectPhoto title={d.title} className="h-20 w-28 shrink-0 rounded"/>
          <div>
            <p className="text-sm font-medium">{d.title}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {d.id} · {d.date}
            </p>
          </div>
          <HealthBadge status={d.status}/><Pill>{defectStatus(d.status)}</Pill>
          {defectStatus(d.status) === "Awaiting Review" && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                setApproval({
                  id: d.id,
                  recordId: d.id,
                  title: d.title,
                  category: "Defect Sign-Offs",
                  detail: "Confirm the rectification has been completed to your satisfaction.",
                  status: "Requires Action",
                })
              }
            >
              Review repair
            </Button>
          )}
        </Openable>
      ))}
      {!officialDefects.length && (
        <p className="text-sm text-muted-foreground">No official defects recorded.</p>
      )}
    </div>
  );
  const messagesContent = () => (
    <div>
      <div className="space-y-5">
        {config.messages.map((m) => (
          <div key={m.id} className="border-b border-border pb-4">
            <div className="flex flex-wrap justify-between gap-2">
              <p className="text-sm font-semibold">{m.author}</p>
              <p className="text-xs text-muted-foreground">{m.date}</p>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{m.text}</p>
            {m.files.map((f) => (
              <p key={f} className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Paperclip className="h-3 w-3" />
                {f} · attachment metadata
              </p>
            ))}
          </div>
        ))}
      </div>
      <form
        className="mt-5 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if ((!message.trim() && !attachments.length) || !allowed("Comment")) return;
          portal.updateProject(projectId, (p) => ({
            ...p,
            messages: [
              ...p.messages,
              {
                id: crypto.randomUUID(),
                author: platform.role === "Client" ? "Sarah Mitchell" : "James Hartley",
                text: message.trim(),
                files: attachments,
                date: stamp(),
              },
            ],
          }));
          notify("New Message");
          setMessage("");
          setAttachments([]);
          toast.success("Project message added (demo)");
        }}
      >
        <Textarea
          aria-label="Project message"
          placeholder="Ask a question or leave a project comment…"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
        {attachments.map((f) => (
          <p key={f} className="text-xs text-muted-foreground">
            {f}
          </p>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline" size="sm">
            <label className="cursor-pointer">
              <Paperclip className="h-4 w-4" />
              Attach files or photos
              <input
                className="sr-only"
                aria-label="Message attachments"
                type="file"
                multiple
                onChange={(e) =>
                  setAttachments(Array.from(e.target.files ?? []).map((f) => f.name))
                }
              />
            </label>
          </Button>
          <Button
            type="submit"
            size="sm"
            disabled={!allowed("Comment") || (!message.trim() && !attachments.length)}
          >
            <Send className="h-4 w-4" />
            Send
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Sample conversation · Attachments are demonstration metadata only
        </p>
      </form>
    </div>
  );
  const milestonesContent = () => (
    <ol className="space-y-4">
      {[
        ["Slab Complete", "Completed"],
        ["Frame Complete", "Completed"],
        ["Lock-Up Stage", "Current"],
        ["Practical Completion", "Upcoming"],
      ].map(([name, state]) => (
        <li className="flex items-center gap-3" key={name}>
          <span
            className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${state === "Completed" ? "bg-chart-5/10 text-chart-5" : state === "Current" ? "bg-azure/10 text-azure" : "bg-muted text-muted-foreground"}`}
          >
            {state === "Completed" ? (
              <Check className="h-4 w-4" />
            ) : (
              <span className="h-2 w-2 rounded-full bg-current" />
            )}
          </span>
          <span className="flex-1 text-sm font-medium">{name}</span>
          <span className="text-xs text-muted-foreground">{state}</span><HealthBadge status={state ?? 'Current'}/>
        </li>
      ))}
    </ol>
  );

  function widget(id: WidgetId) {
    switch (id) {
      case "approvals":
        return approvalList();
      case "updates":
        return config.updates[0] ? <Openable label="Open latest builder update" onOpen={()=>{const latest=config.updates[0];if(latest)setReadDetail({title:'Builder update',body:updateContent(latest)})}}>{updateContent(config.updates[0])}</Openable> : <p>No updates yet.</p>;
      case "progress":
        return (
          <Openable label="Open project progress" onOpen={()=>setReadDetail({title:'Project progress',body:<div className="space-y-4">{config.stages.map(s=><div key={s.name}><p className="text-sm">{s.name} · {s.completion}% complete · {s.weight}% weight</p><Meter value={s.completion}/></div>)}</div>})}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs text-muted-foreground">Current stage</p>
                <p className="mt-1 font-semibold">Construction · Lock-up</p>
              </div>
              <p className="text-2xl font-semibold text-azure">
                {totalProgress}%{" "}
                <span className="text-sm font-normal text-muted-foreground">Complete</span>
              </p>
            </div>
            <Meter value={totalProgress} className="mt-4" />
            <div className="mt-5 space-y-3">
              {config.stages.map((s) => (
                <div key={s.name} className="flex justify-between text-xs">
                  <span>{s.name}</span>
                  <span className="text-muted-foreground">
                    {s.completion}% complete · {s.weight}% weighting
                  </span>
                </div>
              ))}
            </div>
          </Openable>
        );
      case "health":
        return (
          <>
            <Button
              variant="ghost"
              className="h-auto w-full justify-between p-0"
              onClick={() => setHealthOpen(true)}
            >
              <span className="text-left">
                <span className="block text-3xl font-semibold">
                  {averageHealth}
                  <span className="text-sm font-normal text-muted-foreground"> / 100</span>
                </span>
                <span className="mt-2 block text-sm text-chart-5">
                  {healthStatus(averageHealth)}
                </span>
              </span>
              <ChevronRight className="h-5 w-5" />
            </Button>
            <div className="mt-5 space-y-3">
              {HEALTH.map((h) => (
                <div key={h.name} className="flex justify-between text-xs">
                  <span>{h.name}</span>
                  <HealthBadge health={h.score>=80?'On Track':h.score>=60?'Attention Required':'Critically Delayed'}/>
                </div>
              ))}
            </div>
          </>
        );
      case "photos":
        return photoGrid();
      case "milestones":
        return milestonesContent();
      case "documents":
        return documentsContent();
      case "financials":
        return financialContent();
      case "defects":
        return defectContent();
      case "contacts":
        return contactsContent();
      case "messages":
        return (
          <>
            <p className="text-sm leading-relaxed">
              {config.messages.at(-1)?.text ?? "No project messages yet."}
            </p>
            {viewButton("Open conversation", "Messages")}
          </>
        );
      case "ai":
        return (
          <>
            <Pill>Coming later</Pill>
            <p className="mt-4 text-sm font-medium">Your project assistant</p>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {[
                "When will my project finish?",
                "Show latest photos.",
                "What approvals require action?",
                "What defects remain open?",
              ].map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck className="h-4 w-4" />
              Client-shared information only
            </p>
          </>
        );
    }
  }
  const widgetView: Partial<Record<WidgetId, View>> = {
    approvals: "Approvals",
    updates: "Updates",
    photos: "Photos",
    documents: "Documents",
    financials: "Financials",
    defects: "Defects",
    contacts: "Contacts",
    messages: "Messages",
  };
  return (
    <div className="client-portal-theme space-y-6"><ReadDetail title={readDetail?.title??null} onClose={()=>setReadDetail(null)}>{readDetail?.body}</ReadDetail>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-azure">Foresite · Client Portal</p>
          <h1 className="mt-2 text-2xl font-semibold">
            {view === "Dashboard"
              ? "Your project, at a glance"
              : view === "Configuration"
                ? "Subscriber controls"
                : view}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {project.title} · Hartley Construction
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-48">
            <Choice
              label="Client project"
              value={projectId}
              options={projects.map((p) => p.id)}
              optionLabels={Object.fromEntries(projects.map((p) => [p.id, p.title]))}
              onChange={(id) => {
                setProjectId(id);
                setView("Dashboard");
              }}
            />
          </div>
          <Button
            variant="outline"
            size="icon"
            aria-label={`Client notifications (${unread})`}
            title="Client notifications"
            onClick={() => setNotificationsOpen(true)}
            className="relative"
          >
            <Bell className="h-4 w-4" />
            {unread > 0 && (
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-construction" />
            )}
          </Button>
          {configure && (
            <Button
              variant="outline"
              size="icon"
              title="Configure portal"
              aria-label="Configure portal"
              onClick={() => navigate("Configuration")}
            >
              <Settings2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </header>
      <nav
        className="flex flex-wrap gap-1 border-y border-border py-2"
        aria-label="Client portal sections"
      >
        {(
          [
            "Dashboard",
            "Approvals",
            "Updates",
            "Photos",
            "Documents",
            "Financials",
            "Defects",
            "Messages",
            "Contacts",
          ] as View[]
        ).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={view === v ? "secondary" : "ghost"}
            onClick={() => navigate(v)}
          >
            {v}
            {v === "Approvals" && pending.length > 0 && (
              <span className="text-xs text-construction">{pending.length}</span>
            )}
          </Button>
        ))}
      </nav>
      {view === "Dashboard" && (
        <>
          <section className="grid gap-5 border-b border-border pb-6 md:grid-cols-[minmax(0,1fr)_16rem]">
            <div>
              <h2 className="text-xl font-semibold">Welcome back, Sarah & David</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Your home is at lock-up. Kitchen joinery and bathroom tiling are complete; next up
                are benchtops, fit-off and painting.
              </p>
              <div className="mt-5 flex flex-wrap gap-5 text-sm">
                <span className="flex items-center gap-2">
                  <CalendarDays className="h-4 w-4 text-azure" />
                  Target completion · 18 Dec 2026
                </span>
                <span className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-azure" />
                  Latest update · 5 Nov
                </span>
              </div>
              <Button
                variant="link"
                className="mt-3 h-auto p-0 text-azure"
                onClick={() => navigate("Approvals")}
              >
                {pending.length} decisions require your attention
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
            <img
              src={homePhoto}
              alt="Sample Smith Residence at lock-up stage"
              width={1280}
              height={768}
              className="aspect-[5/3] w-full rounded-lg object-cover"
            />
          </section>
          <div className="grid items-start gap-5 lg:grid-cols-2">
            {template?.widgets
              .filter((w) => w.enabled)
              .map((w) => (
                <Widget
                  key={w.id}
                  title={w.name}
                  wide={["approvals", "updates", "photos"].includes(w.id)}
                  action={
                    widgetView[w.id]
                      ? viewButton("View all", widgetView[w.id] ?? "Dashboard")
                      : undefined
                  }
                >
                  {widget(w.id)}
                </Widget>
              ))}
          </div>
          {!template?.widgets.some((w) => w.enabled) && (
            <p className="py-8 text-sm text-muted-foreground">
              No dashboard widgets enabled for this template.
            </p>
          )}
        </>
      )}
      {view === "Approvals" && (
        <section>
          <h2 className="mb-5 font-semibold">Your decisions</h2>
          {approvalList(true)}
        </section>
      )}
      {view === "Updates" && (
        <section>
          <div className="mb-6 flex items-center justify-between gap-3">
            <h2 className="font-semibold">Project update history</h2>
            {allowed("Review suggestion") && (
              <Button size="sm" onClick={() => setUpdateOpen(true)}>
                <Plus className="h-4 w-4" />
                Publish update
              </Button>
            )}
          </div>
          <div className="space-y-8">
            {config.updates.map((u) => (
              <Openable key={u.id} label={`Open update ${u.date}`} onOpen={()=>setReadDetail({title:`Builder update · ${u.date}`,body:updateContent(u)})} className="border-b border-border pb-8">
                {updateContent(u)}
              </Openable>
            ))}
          </div>
        </section>
      )}
      {view === "Photos" && (
        <section>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-semibold">Photo timeline</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Sample progress imagery · {PHOTOS.length} photos
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="w-44">
                <Choice
                  label="Photo order"
                  value={photoOrder}
                  options={["Newest First", "Oldest First"]}
                  onChange={setPhotoOrder}
                />
              </div>
              <div className="w-44">
                <Choice
                  label="Photo area"
                  value={photoArea}
                  options={["All Photos", ...PHOTO_AREAS]}
                  onChange={setPhotoArea}
                />
              </div>
            </div>
          </div>
          {photoGrid()}
        </section>
      )}
      {view === "Documents" && (
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Shared with you</h2>
            <div className="w-48">
              <Choice
                label="Shared document category"
                value={documentCategory}
                options={[
                  "All categories",
                  ...new Set(documents.map((d) => d.portalCategory ?? d.category)),
                ]}
                onChange={setDocumentCategory}
              />
            </div>
          </div>
          {documentsContent()}
        </section>
      )}
      {view === "Financials" && (
        <section>
          <h2 className="mb-6 font-semibold">Your contract summary</h2>
          {financialContent()}
        </section>
      )}
      {view === "Contacts" && (
        <section>
          <h2 className="mb-6 font-semibold">Your project team</h2>
          {contactsContent()}
        </section>
      )}
      {view === "Messages" && (
        <section className="max-w-3xl">
          <h2 className="mb-6 font-semibold">{project.title} conversation</h2>
          {messagesContent()}
        </section>
      )}
      {view === "Defects" && live && (
        <section className="space-y-5">
          <h2 className="font-semibold">Project defects</h2>
          <DefectsEmbedded place="client" {...liveProject} />
        </section>
      )}
      {view === "Defects" && !live && (
        <section className="space-y-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-semibold">Project defects</h2>
            <Button
              size="sm"
              onClick={() => setSuggestionOpen(true)}
              disabled={!allowed("Submit defect")}
            >
              <Plus className="h-4 w-4" />
              Suggest a defect
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {["Open", "In Progress", "Awaiting Review", "Closed"].map((s) => (
              <div key={s} className="border-b border-border pb-4">
                <p className="text-xs text-muted-foreground">{s}</p>
                <p className="mt-2 text-2xl font-semibold">
                  {officialDefects.filter((d) => defectStatus(d.status) === s).length}
                </p>
              </div>
            ))}
          </div>
          {defectContent()}
          <div className="border-t border-border pt-6">
            <h3 className="font-semibold">Client suggestions</h3>
            <ol className="my-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {[
                "Client Submission",
                "Suggested Defect",
                "Builder Review",
                "Accepted / Rejected",
                "Official Defect",
              ].map((s, i) => (
                <li className="flex items-center gap-2" key={s}>
                  {s}
                  {i < 4 && <ArrowRight className="h-3 w-3" />}
                </li>
              ))}
            </ol>
            {config.suggestions.map((s) => (
              <article key={s.id} className="border-b border-border py-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <h4 className="text-sm font-semibold">
                    {s.title} · {s.area}
                  </h4>
                  <Pill
                    tone={
                      s.status === "Accepted" ? "good" : s.status === "Rejected" ? "bad" : "warn"
                    }
                  >
                    {s.status}
                  </Pill>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{s.description}</p>
                {s.files.map((f) => (
                  <p key={f} className="mt-2 text-xs text-muted-foreground">
                    {f} · attachment metadata
                  </p>
                ))}
                {s.recordId && (
                  <p className="mt-2 text-xs text-azure">Official defect: {s.recordId}</p>
                )}
                {s.reason && (
                  <p className="mt-2 text-xs text-muted-foreground">Builder review: {s.reason}</p>
                )}
                {allowed("Review suggestion") && s.status === "Suggested Defect" && (
                  <div className="mt-4 space-y-3">
                    <Input
                      aria-label={`Review note ${s.title}`}
                      placeholder="Builder review note (required to reject)"
                      value={reviewReasons[s.id] ?? ""}
                      onChange={(e) =>
                        setReviewReasons((old) => ({ ...old, [s.id]: e.target.value }))
                      }
                    />
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          const record = makeRecord("Defect", s.title, {
                            project: project.title,
                            status: "Reported",
                            category: s.area,
                            notes: s.description,
                          });
                          platform.save(record);
                          portal.updateProject(projectId, (p) => ({
                            ...p,
                            suggestions: p.suggestions.map((x) =>
                              x.id === s.id
                                ? suggestionDecision(x, "Accepted", record.id, reviewReasons[s.id])
                                : x,
                            ),
                          }));
                          notify("Defect Status Changed: suggestion accepted");
                          toast.success("Suggestion accepted as an official defect");
                        }}
                      >
                        Accept suggestion
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={!reviewReasons[s.id]?.trim()}
                        onClick={() => {
                          portal.updateProject(projectId, (p) => ({
                            ...p,
                            suggestions: p.suggestions.map((x) =>
                              x.id === s.id
                                ? suggestionDecision(x, "Rejected", undefined, reviewReasons[s.id])
                                : x,
                            ),
                          }));
                          notify("Defect Status Changed: suggestion rejected");
                        }}
                      >
                        Reject suggestion
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            ))}
            {!config.suggestions.length && (
              <p className="text-sm text-muted-foreground">No suggestions submitted yet.</p>
            )}
          </div>
        </section>
      )}
      {view === "Configuration" &&
        (configure ? (
          <TemplateEditor projectId={projectId} config={config} />
        ) : (
          <p>Access Restricted</p>
        ))}
      <footer className="border-t border-border pt-4 text-xs text-muted-foreground">
        Client Portal V1 · Sample project, contacts and imagery · Session-only demonstration
      </footer>
      <Dialog open={Boolean(approval)} onOpenChange={(open) => !open && setApproval(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{approval?.title}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">{approval?.category}</p>
          <p className="text-sm leading-relaxed">{approval?.detail}</p>
          {approval?.amount !== undefined && (
            <p className="text-xl font-semibold">{money(approval.amount)}</p>
          )}
          {approval?.status === "Requires Action" ? (
            <>
              <Textarea
                aria-label="Decision comment"
                placeholder="Comment on your decision (optional)"
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
              />
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  disabled={!allowed("Reject")}
                  onClick={() => decide("Rejected")}
                >
                  <X className="h-4 w-4" />
                  Reject
                </Button>
                <Button disabled={!allowed("Approve")} onClick={() => decide("Approved")}>
                  <Check className="h-4 w-4" />
                  Approve
                </Button>
              </div>
            </>
          ) : (
            <Pill
              tone={
                approval?.status === "Approved"
                  ? "good"
                  : approval?.status === "Rejected"
                    ? "bad"
                    : "muted"
              }
            >
              {approval?.status}
            </Pill>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={healthOpen} onOpenChange={setHealthOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Project health breakdown</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            {HEALTH.map((h) => (
              <div key={h.name}>
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{h.name}</span>
                  <span>{h.score}/100</span>
                </div>
                <Meter value={h.score} tone={h.score >= 80 ? "good" : "warn"} className="mt-2" />
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{h.detail}</p>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(photo)} onOpenChange={(open) => !open && setPhoto(null)}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>{photo?.title}</DialogTitle>
          </DialogHeader>
          {photo && (
            <>
              <img
                src={photo.src}
                alt={photo.title}
                width={1024}
                height={768}
                className="max-h-[65vh] w-full object-contain"
              />
              <p className="text-xs text-muted-foreground">
                {photo.area} · {photo.date} · Sample project photograph
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(selectedDocument)}
        onOpenChange={(open) => !open && setDocumentId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedDocument?.title}</DialogTitle>
          </DialogHeader>
          <FileText className="h-10 w-10 text-azure" />
          <p className="text-sm">
            {selectedDocument?.portalCategory ?? selectedDocument?.category} · Revision{" "}
            {selectedDocument?.revision}
          </p>
          <p className="text-sm text-muted-foreground">
            Explicitly shared by your builder · {selectedDocument?.date}
          </p>
          <p className="text-xs text-muted-foreground">
            Document record preview. File viewing and downloads will connect in a future stage.
          </p>
        </DialogContent>
      </Dialog>
      <Sheet open={notificationsOpen} onOpenChange={setNotificationsOpen}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetTitle>Client notifications</SheetTitle>
          <Button
            variant="ghost"
            size="sm"
            className="mt-4"
            onClick={() =>
              portal.updateProject(projectId, (p) => ({
                ...p,
                notifications: p.notifications.map((n) => ({ ...n, read: true })),
              }))
            }
          >
            Mark all read
          </Button>
          <div className="mt-4 divide-y divide-border">
            {config.notifications.map((n) => (
              <Button
                key={n.id}
                variant="ghost"
                className="h-auto w-full justify-start whitespace-normal rounded-none py-4 text-left"
                onClick={() => {
                  portal.updateProject(projectId, (p) => ({
                    ...p,
                    notifications: p.notifications.map((x) =>
                      x.id === n.id ? { ...x, read: true } : x,
                    ),
                  }));
                  setNotificationsOpen(false);
                  navigate(
                    n.title.includes("Photo")
                      ? "Photos"
                      : n.title.includes("Message")
                        ? "Messages"
                        : n.title.includes("Variation")
                          ? "Approvals"
                          : n.title.includes("Defect")
                            ? "Defects"
                            : "Updates",
                  );
                }}
              >
                <span
                  className={`mr-3 h-2 w-2 shrink-0 rounded-full ${n.read ? "bg-border" : "bg-azure"}`}
                />
                <span>
                  <span className="block text-sm">{n.title}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{n.date}</span>
                </span>
              </Button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
      <Dialog open={suggestionOpen} onOpenChange={setSuggestionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Suggest a defect</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                !suggestionTitle.trim() ||
                !suggestionDescription.trim() ||
                !allowed("Submit defect")
              )
                return;
              portal.updateProject(projectId, (p) => ({
                ...p,
                suggestions: [
                  ...p.suggestions,
                  {
                    id: crypto.randomUUID(),
                    title: suggestionTitle.trim(),
                    area: suggestionArea,
                    description: suggestionDescription.trim(),
                    files: suggestionFiles,
                    status: "Suggested Defect",
                  },
                ],
              }));
              notify("Defect suggestion submitted for Builder Review");
              setSuggestionOpen(false);
              setSuggestionTitle("");
              setSuggestionDescription("");
              setSuggestionFiles([]);
              toast.success("Suggestion sent for builder review (demo)");
            }}
          >
            <label className="grid gap-2 text-sm">
              Defect title
              <Input
                required
                aria-label="Defect title"
                value={suggestionTitle}
                onChange={(e) => setSuggestionTitle(e.target.value)}
              />
            </label>
            <Choice
              label="Defect area"
              value={suggestionArea}
              options={PHOTO_AREAS}
              onChange={setSuggestionArea}
            />
            <label className="grid gap-2 text-sm">
              Description
              <Textarea
                required
                aria-label="Defect description"
                value={suggestionDescription}
                onChange={(e) => setSuggestionDescription(e.target.value)}
              />
            </label>
            <Input
              type="file"
              multiple
              accept="image/*,.pdf"
              aria-label="Defect photos"
              onChange={(e) =>
                setSuggestionFiles(Array.from(e.target.files ?? []).map((f) => f.name))
              }
            />
            <p className="text-xs text-muted-foreground">
              Your builder must review and accept suggestions before they become official defects.
              Attachments are metadata only in this demo.
            </p>
            <Button type="submit">Submit suggestion</Button>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={updateOpen} onOpenChange={setUpdateOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Publish structured builder update</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!allowed("Review suggestion")) return;
              portal.updateProject(projectId, (p) => ({
                ...p,
                updates: [
                  {
                    ...updateDraft,
                    id: crypto.randomUUID(),
                    author: "James Hartley",
                    date: "2026-11-05",
                  },
                  ...p.updates,
                ],
              }));
              notify("New Builder Update");
              if (updateDraft.photos.length) notify("New Photos Uploaded");
              setUpdateOpen(false);
              setUpdateDraft({ completed: "", upcoming: "", risks: "", approvals: "", photos: [] });
              toast.success("Structured update published (demo)");
            }}
          >
            {(
              [
                ["completed", "Completed This Period"],
                ["upcoming", "Upcoming Works"],
                ["risks", "Risks / Delays"],
                ["approvals", "Approvals Required"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="grid gap-2 text-sm">
                {label}
                <Textarea
                  aria-label={label}
                  required
                  value={updateDraft[key]}
                  onChange={(e) => setUpdateDraft((d) => ({ ...d, [key]: e.target.value }))}
                />
              </label>
            ))}
            <fieldset>
              <legend className="mb-3 text-sm">Attached Photos</legend>
              {PHOTOS.map((p) => (
                <label key={p.id} className="mb-2 flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={updateDraft.photos.includes(p.id)}
                    onCheckedChange={(checked) =>
                      setUpdateDraft((d) => ({
                        ...d,
                        photos:
                          checked === true
                            ? [...d.photos, p.id]
                            : d.photos.filter((x) => x !== p.id),
                      }))
                    }
                  />
                  {p.title}
                </label>
              ))}
            </fieldset>
            <Button type="submit">Publish update</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
