import { useQuery } from "@tanstack/react-query";
import { IJournal } from "../../IJournal";
import { JournalType } from "../../JournalType";
import { ServerApi } from "../../ServerApi";
import { queryKeysFactory } from "../queryKeysFactory";

// Asks the API instead of looking at the entries on screen, as these might be
// filtered. Undefined as long as it is not known, or if it is not a timer.
export const useIsTimerRunningQuery = (
  journal: IJournal,
): boolean | undefined => {
  const journalId = journal.id ?? "";

  const { data: activeEntry } = useQuery({
    queryKey: queryKeysFactory.activeEntry(journalId),
    queryFn: () => ServerApi.getActiveEntry(journalId),
    enabled: journal.type === JournalType.Timer,
  });

  return activeEntry === undefined ? undefined : activeEntry !== null;
};
