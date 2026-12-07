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

export const timeOf = (r: PlatformRecord) => (/^\d{1,2}:\d{2}$/.test(r.notes) ? r.notes.padStart(5, "0") : "");

export function whenLabel(date: string, today: Date) {
  const d = differenceInCalendarDays(parseISO(date), today);
  return d === 0 ? "Today" : d === 1 ? "Tomorrow" : d < 7 ? `In ${d} days` : format(parseISO(date), "EEE d MMM");
}
