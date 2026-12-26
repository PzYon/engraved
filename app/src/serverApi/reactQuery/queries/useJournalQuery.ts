import { useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { IJournal } from "../../IJournal";

export const useJournalQuery = (journalId: string) => {
  const queryClient = useQueryClient();

  const { data: journal } = useQuery<IJournal | null>({
    queryKey: queryKeysFactory.journal(journalId),

    queryFn: () =>
      journalId ? ServerApi.getJournal(journalId) : Promise.resolve(null),

    // The lists hold complete journals, so one opened from there is on screen
    // right away, even when offline.
    placeholderData: () =>
      queryClient
        .getQueriesData<IJournal[]>({
          queryKey: queryKeysFactory.prefixes.journalLists(),
        })
        .flatMap(([, journals]) => journals ?? [])
        .find((j) => j.id === journalId),
  });

  return journal;
};
