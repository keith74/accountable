import { differenceInCalendarDays, format } from "date-fns";

/** A plain date, such as "2027-01-20", as that day here. new Date() would read it as UTC and could show the day before. */
export function parseDay(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year!, month! - 1, date!);
}

/** Mar 14, 2027 */
export const formatDay = (day: string) => format(parseDay(day), "MMM d, yyyy");

/** Jan */
export const formatMonth = (day: string) => format(parseDay(day), "MMM");

/** January 2027 */
export const formatMonthAndYear = (day: string) =>
  format(parseDay(day), "MMMM yyyy");

/** Days from today: negative is in the past. */
export const daysFrom = (day: string, today: string) =>
  differenceInCalendarDays(parseDay(day), parseDay(today));

export const daysLate = (days: number) =>
  `${days} ${days === 1 ? "day" : "days"} late`;

/** When something is due: "3 days late", "Today", "Tomorrow", or its date. */
export function formatDue(day: string, today: string): string {
  const days = daysFrom(day, today);
  if (days < 0) return daysLate(-days);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return formatDay(day);
}

export type FollowUpState = "done" | "overdue" | "today" | "upcoming";

export function followUpState(
  day: string,
  done: boolean,
  today: string,
): FollowUpState {
  if (done) return "done";
  const days = daysFrom(day, today);
  return days < 0 ? "overdue" : days === 0 ? "today" : "upcoming";
}

/** When something happened, in this computer's time zone: "Today, 11:20 AM" or "Mar 14, 2027, 3:30 PM". */
export function formatTime(time: string, today: string): string {
  const moment = new Date(time);
  const days = differenceInCalendarDays(moment, parseDay(today));
  const day =
    days === 0
      ? "Today"
      : days === -1
        ? "Yesterday"
        : format(moment, "MMM d, yyyy");
  return `${day}, ${format(moment, "h:mm a")}`;
}

/** For a date and time field, which wants this computer's time without a zone: "2027-03-14T15:30". */
export const toTimeField = (moment: Date) =>
  format(moment, "yyyy-MM-dd'T'HH:mm");
