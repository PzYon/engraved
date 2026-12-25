import { IEntry } from "../../../serverApi/IEntry";
import { ITimerEntry } from "../../../serverApi/ITimerEntry";
import { JournalType } from "../../../serverApi/JournalType";

interface ISubmitTexts {
  label: string;
  successTitle: string;
}

export function getSubmitTexts(
  journalType: JournalType,
  entry: IEntry | undefined,
  startDate: string | undefined,
  endDate: string | undefined,
): ISubmitTexts {
  if (journalType === JournalType.Timer) {
    if (!entry && !endDate) {
      return { label: "Start", successTitle: "Started timer" };
    }

    if (entry && isStopping(entry as ITimerEntry, startDate, endDate)) {
      return { label: "Stop", successTitle: "Stopped timer" };
    }
  }

  return entry
    ? { label: "Update entry", successTitle: "Updated entry" }
    : { label: "Add entry", successTitle: "Added entry" };
}

function isStopping(
  entry: ITimerEntry,
  startDate: string | undefined,
  endDate: string | undefined,
) {
  // Without an end date, the API stops a running timer unless its start date
  // has been changed.
  return !entry.endDate && (!!endDate || startDate === entry.startDate);
}
