/** Display pieces for trade compliance; free of app state so they can be tested on their own. */
import { BadgeCheck, ClipboardList, CreditCard, FileText, HeartPulse, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Pill, StatusPill } from '@/components/app/primitives';
import { FormActions } from '@/components/forms/FormKit';
import type { ApiComplianceDocument, ApiComplianceItem, ApiComplianceType, ApiTradeCompliance } from '@/lib/api/foresiteApi';
import { ASK_APPROVER, blockedLines, companyChip, documentStatus, expiredFlag, expiryLine, reasonIssue, stateChip, typeLabel, type Blocked, type Chip } from '@/lib/services/compliance';

const orange = (chip: Chip) => (chip.tone === 'warn' ? 'text-construction-text' : '');
export const TYPE_ICON: Record<string, LucideIcon> = { public_liability: ShieldCheck, workers_comp: HeartPulse, trade_licence: BadgeCheck, white_card: CreditCard, high_risk_ticket: TriangleAlert, swms: ClipboardList, other: FileText };
export const typeIcon = (docType: string): LucideIcon => TYPE_ICON[docType] ?? FileText;

/** Green valid, amber expiring, grey waiting for review, red expired, rejected or missing. */
export function StateChip({ state, daysLeft }: { state: string | null | undefined; daysLeft?: number | null | undefined }) {
  const chip = stateChip(state, daysLeft);
  return <StatusPill tone={chip.tone}><span data-state={state ?? ''} data-tone={chip.tone} className={orange(chip)}>{chip.label}</span></StatusPill>;
}
export function DocumentStatusChip({ doc, view }: { doc: ApiComplianceDocument; view: 'owner' | 'builder' }) {
  const chip = documentStatus(doc, view);
  return <StatusPill tone={chip.tone}><span data-tone={chip.tone} className={`break-words ${orange(chip)}`}>{chip.label}</span></StatusPill>;
}
export function ExpiredFlag({ doc }: { doc: ApiComplianceDocument }) {
  const flag = expiredFlag(doc);
  return flag ? <p role="note" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{flag}</p> : null;
}
export function CompanyChip({ trade }: { trade: Pick<ApiTradeCompliance, 'compliant' | 'overridden'> }) { const chip = companyChip(trade); return <StatusPill tone={chip.tone}>{chip.label}</StatusPill>; }

/** One required type for one company: its name with a chip coloured by state. */
export function ItemChip({ item, types }: { item: ApiComplianceItem; types: readonly ApiComplianceType[] }) {
  const chip = stateChip(item.state, item.days_left);
  return <Pill tone={chip.tone} className={orange(chip)}>{typeLabel(types, item.doc_type, item.label)} · {chip.label}</Pill>;
}

/** One document in a list: type, company or title, expiry and status. */
export function DocumentRow({ doc, types, view, lead, onOpen }: { doc: ApiComplianceDocument; types: readonly ApiComplianceType[]; view: 'owner' | 'builder'; lead?: string | undefined; onOpen: () => void }) {
  const label = typeLabel(types, doc.doc_type, doc.label);
  return <li>
    <button type="button" aria-label={`Open ${lead ? `${lead} ` : ''}${label}`} onClick={onOpen} className="grid min-h-14 w-full cursor-pointer gap-2 px-4 py-3 text-left outline-none hover:bg-surface focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <span className="min-w-0"><span className="block break-words text-sm font-medium text-foreground">{lead ? `${lead} · ${label}` : label}</span><span className="block break-words text-xs text-muted-foreground">{[doc.title, doc.document_number ? `No. ${doc.document_number}` : '', expiryLine(doc)].filter(Boolean).join(' · ')}</span></span>
      <span className="flex flex-wrap items-center gap-2"><DocumentStatusChip doc={doc} view={view} /></span>
    </button>
  </li>;
}

/** What is stopping a trade company from being hired, and who can approve hiring anyway. */
export function BlockedDetails({ blocked, types, mayApprove }: { blocked: Blocked; types: readonly ApiComplianceType[]; mayApprove: boolean }) {
  const lines = blockedLines(blocked, types);
  return <div className="space-y-4" data-testid="compliance-blocked">
    <p className="text-sm text-foreground">{blocked.message}</p>
    {lines.length > 0 && <ul className="divide-y divide-border rounded-lg border border-border">{lines.map(line => <li key={line.docType} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 text-sm"><span className="break-words font-medium">{line.label}</span><StatusPill tone={line.chip.tone}>{line.chip.label}</StatusPill></li>)}</ul>}
    {!mayApprove && <p role="note" className="rounded-md border border-border bg-surface px-3 py-2.5 text-sm text-muted-foreground">{ASK_APPROVER}</p>}
  </div>;
}

/** Reject stays disabled until there is a reason of at least 3 characters. */
export function RejectActions({ reason, busy, onCancel }: { reason: string; busy: boolean; onCancel: () => void }) {
  return <FormActions onCancel={onCancel} busy={busy} busyLabel="Rejecting…" label="Reject document" blocked={reasonIssue(reason)} />;
}
/** "Approve hiring anyway" needs a reason too. */
export function OverrideActions({ reason, busy, onCancel }: { reason: string; busy: boolean; onCancel: () => void }) {
  return <FormActions onCancel={onCancel} busy={busy} busyLabel="Approving…" label="Approve hiring anyway" blocked={reasonIssue(reason, 'why you are hiring anyway')} />;
}
