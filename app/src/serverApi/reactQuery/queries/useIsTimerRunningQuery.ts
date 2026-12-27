import { IJournal } from "../../IJournal";
import { JournalType } from "../../JournalType";
import { useActiveEntryQuery } from "./useActiveEntryQuery";

// Asks the API instead of looking at the entries on screen, as these might be
// filtered. Undefined as long as it is not known, or if it is not a timer.
export const useIsTimerRunningQuery = (
  journal: IJournal,
): boolean | undefined => {
  const { activeEntry } = useActiveEntryQuery(
    journal.id ?? "",
    journal.type === JournalType.Timer,
  );

  return activeEntry === undefined ? undefined : activeEntry !== null;
};
