/**
 * Browser-safe rules shared by every "Create new …" form: Australian dates, dollar amounts,
 * quick date chips, initials and plain-English checks. Nothing here changes what a form sends.
 */
import type { PlatformRecord, RecordKind } from '@/content/platform';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-10-14" → "14 Oct 2026". Anything that is not a calendar day comes back unchanged. */
export function formatAuDate(iso: string | null | undefined): string {
  const match = ISO_DAY.exec(iso ?? '');
  if (!match) return iso ?? '';
  const month = MONTHS[Number(match[2]) - 1];
  return month ? `${Number(match[3])} ${month} ${match[1]}` : iso ?? '';
}

export function toIsoDay(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
export function fromIsoDay(iso: string): Date | undefined {
  const match = ISO_DAY.exec(iso);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
}

export const DATE_CHIPS = ['Today', 'Tomorrow', 'Next week', 'In 2 weeks', 'No date'] as const;
export type DateChip = (typeof DATE_CHIPS)[number];
const CHIP_DAYS: Record<DateChip, number | null> = { Today: 0, Tomorrow: 1, 'Next week': 7, 'In 2 weeks': 14, 'No date': null };
/** The day a quick chip stands for, counted from today; "No date" is an empty value. */
export function chipDate(chip: DateChip, today: Date): string {
  const days = CHIP_DAYS[chip];
  if (days === null) return '';
  const next = new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  return toIsoDay(next);
}
export function chipFor(value: string, today: Date): DateChip | null {
  return DATE_CHIPS.find(chip => chipDate(chip, today) === value) ?? null;
}

/** 0 is shown as an empty box with a placeholder, never as a bare "0". */
export function formatMoneyInput(amount: number | null | undefined): string {
  if (!amount || !Number.isFinite(amount)) return '';
  return amount.toLocaleString('en-AU', { maximumFractionDigits: 2 });
}
/** Reads what a person typed ("1,250", "$5k", "1.2m") as dollars; nonsense and negatives become 0. */
export function parseMoneyInput(text: string): number {
  const clean = text.replace(/[$,\s]/g, '').toLowerCase();
  const match = /^(\d*\.?\d+)([km])?$/.exec(clean);
  if (!match) return 0;
  const value = Number(match[1]) * (match[2] === 'k' ? 1_000 : match[2] === 'm' ? 1_000_000 : 1);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) / 100 : 0;
}
export const MONEY_CHIPS = [1_000, 5_000, 10_000] as const;
export const moneyChipLabel = (amount: number) => `+$${amount / 1000}k`;

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1]?.[0] ?? '' : '')).toUpperCase() || '?';
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const emailIssue = (email: string) => (!email.trim() ? 'Enter their email address.' : EMAIL.test(email.trim()) ? null : 'That email doesn’t look right. Check for a typo, e.g. sam@builder.com.au.');

const NAME_FIELD: Record<RecordKind, string> = {
  Project: 'Give the project a name.', Task: 'Give the task a short title.', Defect: 'Say what the defect is, in a few words.',
  Document: 'Give the document a title.', Communication: 'Add a subject so this is easy to find later.', Variation: 'Give this a short title.',
  Client: 'Enter the client’s name.', Trade: 'Enter the trade or company name.', Event: 'Give the event a title.',
};
export type RecordIssues = Partial<Record<'title' | 'project' | 'email' | 'date', string>>;
/**
 * The only things a person must fill in. `projects` is the list the form offers; in database mode
 * that is the real projects, so a task cannot be saved against a sample one.
 */
export function recordIssues(record: PlatformRecord, options: { projects?: readonly string[]; requireProject?: boolean } = {}): RecordIssues {
  const issues: RecordIssues = {};
  if (!record.title.trim()) issues.title = NAME_FIELD[record.kind];
  if (options.requireProject && record.kind !== 'Project' && !(options.projects ?? []).includes(record.project)) {
    issues.project = (options.projects ?? []).length ? `Choose which project this ${record.kind.toLowerCase()} belongs to.` : `Add a project first, then create its ${record.kind.toLowerCase()}s.`;
  }
  if ((record.kind === 'Client' || record.kind === 'Trade') && record.email.trim() && !EMAIL.test(record.email.trim())) issues.email = 'That email doesn’t look right. Check for a typo.';
  if (record.kind === 'Project' && record.startDate && record.date && record.date < record.startDate) issues.date = 'The target finish is before the start date.';
  return issues;
}

/** Where a new record is shown, so "View" can take the person straight to it. */
export const RECORD_HOME: Record<RecordKind, string> = {
  Project: '/app/projects', Task: '/app/tasks', Defect: '/app/defects', Document: '/app/documents', Communication: '/app/communications',
  Variation: '/app/financials', Client: '/app/clients', Trade: '/app/trades', Event: '/app/calendar',
};

const LAST_KEY = 'foresite.form.last.v1';
/** The last choice for a picker (for example the assignee) is remembered on this device only. */
export function readLastChoice(field: string): string {
  try { const all = JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}') as Record<string, unknown>; const value = all[field]; return typeof value === 'string' ? value : ''; } catch { return ''; }
}
export function rememberChoice(field: string, value: string) {
  try { const all = JSON.parse(window.localStorage.getItem(LAST_KEY) ?? '{}') as Record<string, unknown>; window.localStorage.setItem(LAST_KEY, JSON.stringify({ ...all, [field]: value })); } catch { /* storage unavailable */ }
}

export const NOTES_LIMIT = 500;
export const notesHint = (text: string, limit = NOTES_LIMIT) => `${text.length} of ${limit} characters`;

/** Document type cards and the stored category each one saves. */
export const DOCUMENT_TYPE_CARDS = [
  { label: 'Drawing', category: 'Drawings' }, { label: 'Contract', category: 'Contracts' }, { label: 'Report', category: 'Reports' },
  { label: 'Photo', category: 'Photos' }, { label: 'Other', category: 'Correspondence' },
] as const;
export const OTHER_DOCUMENT_CATEGORIES = ['Specifications', 'Programs', 'Financial Files', 'Correspondence'] as const;
export function documentCard(category: string): string {
  return DOCUMENT_TYPE_CARDS.find(card => card.category === category && card.label !== 'Other')?.label ?? 'Other';
}
/** A sensible first guess from the file itself, so most uploads need no typing. */
export function guessDocumentCategory(fileName: string, mime = ''): string {
  if (/^image\//.test(mime) || /\.(jpe?g|png|heic|webp)$/i.test(fileName)) return 'Photos';
  if (/\.(dwg|dxf)$/i.test(fileName) || /drawing|plan|elevation|section/i.test(fileName)) return 'Drawings';
  if (/contract|agreement/i.test(fileName)) return 'Contracts';
  if (/report|inspection/i.test(fileName)) return 'Reports';
  return 'Correspondence';
}
export const titleFromFileName = (name: string) => name.replace(/\.[a-z0-9]{1,5}$/i, '').replace(/[_-]+/g, ' ').trim();
