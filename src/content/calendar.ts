import { addDays, addMonths, addYears, differenceInCalendarDays, format, parseISO } from "date-fns";
import type { PlatformRecord } from "./platform";

/** Calendar entry types: colour token, family (communication vs site work) and urgency rank. */
export const CALENDAR_TYPES = {
  Call: { tone: "var(--cal-call)", family: "Communication", rank: 2 },
  Message: { tone: "var(--cal-message)", family: "Communication", rank: 3 },
  Email: { tone: "var(--cal-email)", family: "Communication", rank: 3 },
  Meeting: { tone: "var(--cal-meeting)", family: "Site & people", rank: 2 },
  Inspection: { tone: "var(--cal-inspection)", family: "Site & people", rank: 1 },
  "Trade Booking": { tone: "var(--cal-trade)", family: "Site & people", rank: 2 },
  Delivery: { tone: "var(--cal-delivery)", family: "Site & people", rank: 2 },
  "Task Due": { tone: "var(--cal-task)", family: "Deadlines", rank: 1 },
  "Permit Expiration": { tone: "var(--cal-permit)", family: "Deadlines", rank: 0 },
} as const;
export type CalendarType = keyof typeof CALENDAR_TYPES;
export const CALENDAR_TYPE_NAMES = Object.keys(CALENDAR_TYPES) as CalendarType[];

export function calendarType(r: PlatformRecord): CalendarType {
  if (r.kind === "Task" || r.category === "Task Due Date") return "Task Due";
  return (r.category in CALENDAR_TYPES ? r.category : "Meeting") as CalendarType;
}

export const UPCOMING_RANGES = ["Next 7 days", "Next 30 days", "Next 12 months"] as const;
export type UpcomingRange = (typeof UPCOMING_RANGES)[number];

export function rangeEnd(today: Date, range: UpcomingRange) {
  return range === "Next 7 days" ? addDays(today, 7) : range === "Next 30 days" ? addMonths(today, 1) : addYears(today, 1);
}

/** Dated items from today up to the range end, soonest first, then earlier time, then urgency. */
export function upcoming(records: PlatformRecord[], today: Date, range: UpcomingRange) {
  const from = format(today, "yyyy-MM-dd");
  const to = format(rangeEnd(today, range), "yyyy-MM-dd");
  return records
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date >= from && r.date <= to)
    .sort((a, b) => a.date.localeCompare(b.date) || timeOf(a).localeCompare(timeOf(b)) || CALENDAR_TYPES[calendarType(a)].rank - CALENDAR_TYPES[calendarType(b)].rank);
}

const validTime = (value: string | undefined) => typeof value === "string" && /^\d{1,2}:\d{2}$/.test(value);
/** New records use the time field; the notes fallback keeps existing sample events readable. */
export const timeOf = (r: PlatformRecord) => validTime(r.time) ? r.time!.padStart(5, "0") : validTime(r.notes) ? r.notes.padStart(5, "0") : "";

export function whenLabel(date: string, today: Date) {
  const d = differenceInCalendarDays(parseISO(date), today);
  return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d < 7 ? `In ${d} days` : format(parseISO(date), "EEE d MMM");
}

const personKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, " ");
export function calendarAssignees(record: PlatformRecord) {
  return [...new Set([record.person, record.responsible]
    .map(name => name.trim())
    .filter(name => name && personKey(name) !== "unassigned"))];
}

/** Personal filtering uses the assigned person only; a responsible organiser does not own every attendee's item. */
export function isMine(record: PlatformRecord, accountName: string) {
  const identity = personKey(accountName);
  return Boolean(identity) && personKey(record.person) === identity;
}

const BOOKABLE = new Set<CalendarType>(["Call", "Meeting", "Inspection", "Trade Booking", "Delivery"]);
export type CalendarClash = { key: string; date: string; time: string; person: string; records: PlatformRecord[] };

/** Exact date/time/person conflicts only; messages, deadlines and unassigned items are not bookings. */
export function calendarClashes(records: PlatformRecord[]): CalendarClash[] {
  const groups = new Map<string, CalendarClash>();
  for (const record of records) {
    const time = timeOf(record);
    if (record.kind !== "Event" || !record.date || !time || !BOOKABLE.has(calendarType(record))) continue;
    for (const person of calendarAssignees(record)) {
      const key = `${record.date}|${time}|${personKey(person)}`;
      const group = groups.get(key);
      if (group) {
        if (!group.records.some(item => item.id === record.id)) group.records.push(record);
      } else groups.set(key, { key, date: record.date, time, person, records: [record] });
    }
  }
  return [...groups.values()].filter(group => group.records.length > 1);
}

export function clashingRecordIds(records: PlatformRecord[]) {
  return new Set(calendarClashes(records).flatMap(group => group.records.map(record => record.id)));
}

export function clashesForRecord(records: PlatformRecord[], candidate: PlatformRecord) {
  const others = records.filter(record => record.id !== candidate.id);
  return calendarClashes([...others, candidate])
    .filter(group => group.records.some(record => record.id === candidate.id))
    .flatMap(group => group.records.filter(record => record.id !== candidate.id))
    .filter((record, index, all) => all.findIndex(item => item.id === record.id) === index);
}

export function rescheduleRecord(record: PlatformRecord, date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("A valid calendar date is required.");
  return { ...record, date };
}

/** Outdoor notes are deliberately manual until a verified forecast provider is connected. */
export function outdoorWeatherNote(record: PlatformRecord) {
  return record.kind === "Event" && record.outdoor === true ? record.weatherNote?.trim() ?? "" : "";
}

export function safeMeetingUrl(value: string | undefined) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch { return ""; }
}

export function phoneHref(value: string | undefined) {
  if (!value) return "";
  const compact = value.trim().replace(/[\s().-]/g, "");
  if (!/^\+?\d{6,15}$/.test(compact)) return "";
  return `tel:${compact}`;
}
