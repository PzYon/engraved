import { addMinutes, isAfter } from "date-fns";
import { ISchedule } from "../../../serverApi/ISchedule";
import { parseDate } from "./parseDate";

export function getNextRecurrence(
  { recurrence, nextOccurrence }: ISchedule,
  now: Date = new Date(),
): Date | undefined {
  if (!recurrence?.dateString) {
    return undefined;
  }

  const nextFromNow = parseDate(recurrence.dateString, now).date;

  if (!nextFromNow || !nextOccurrence || isAfter(nextFromNow, nextOccurrence)) {
    return nextFromNow;
  }

  // Completed early: a calendar date (e.g. "tue") resolves to the occurrence
  // being completed (or one before it). The parser would also return that same
  // date when starting exactly from it, so start slightly later.
  return parseDate(recurrence.dateString, addMinutes(nextOccurrence, 1)).date;
}
