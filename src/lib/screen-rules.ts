import type { PlatformRecord } from '@/content/platform';
export const SAMPLE_DAY = '2026-10-14';
export const isTaskDone = (r: Pick<PlatformRecord, 'status'>) => ['Completed', 'Completed & Signed Off'].includes(r.status);
export const awaitsSignOff = (r: Pick<PlatformRecord, 'status'>) => ['Rectified','Fixed','Awaiting Approval','Awaiting Inspection','Awaiting Client Review','Awaiting Review','Ready For Sign Off'].includes(r.status);
export type DefectFilter = 'Overdue 7+ days'|'Overdue 14+ days'|'Critical'|'Awaiting sign-off';
export const DEFECT_FILTERS: DefectFilter[] = ['Overdue 7+ days','Overdue 14+ days','Critical','Awaiting sign-off'];
export function daysLate(date: string, today: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date.slice(0,10))) return 0;
  const diff = (Date.parse(today.slice(0,10)) - Date.parse(date.slice(0,10))) / 86400000;
  return Number.isFinite(diff) ? Math.max(0, Math.floor(diff)) : 0;
}
export function matchesDefect(r: PlatformRecord, filter: string, today: string) {
  if (r.status === 'Closed') return false;
  if (filter === 'Overdue 7+ days') return daysLate(r.date, today) >= 7;
  if (filter === 'Overdue 14+ days') return daysLate(r.date, today) >= 14;
  if (filter === 'Critical') return r.category.toLowerCase() === 'critical';
  if (filter === 'Awaiting sign-off') return awaitsSignOff(r);
  return true;
}
export function taskSections(tasks: PlatformRecord[]) {
  return { open: tasks.filter(r => !isTaskDone(r)), completed: tasks.filter(isTaskDone) };
}
export const completedDay = (r: PlatformRecord) => r.remote?.completedDate?.slice(0,10) || (isTaskDone(r) && r.tags.match(/(?:^|, )completed:(\d{4}-\d{2}-\d{2})/)?.[1]) || '';
/** Date marker is session-only; live writes still use the unchanged API mapping. */
export function completeForDisplay(r: PlatformRecord, today: string, live: boolean): PlatformRecord {
  return { ...r, status: 'Completed & Signed Off', progress: 100, ...(!live ? { tags: [r.tags.replace(/(?:^|, )completed:\d{4}-\d{2}-\d{2}/g,''), `completed:${today}`].filter(Boolean).join(', ') } : {}) };
}
export const contactHref = (kind: 'tel'|'sms'|'mailto', value: string) => `${kind}:${kind === 'mailto' ? value.trim() : value.replace(/[^\d+]/g,'')}`;
