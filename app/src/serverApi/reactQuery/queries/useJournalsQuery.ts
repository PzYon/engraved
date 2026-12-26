import { useQuery } from "@tanstack/react-query";
import { IJournal } from "../../IJournal";
import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import { JournalType } from "../../JournalType";

export const useJournalsQuery = (
  searchText?: string,
  journalTypes?: JournalType[],
  favoritesOnly?: boolean,
  journalIds?: string[],
  enabled = true,
): IJournal[] =>
  useJournalsQueryWithState(
    searchText,
    journalTypes,
    favoritesOnly,
    journalIds,
    enabled,
  ).journals;

export const useJournalsQueryWithState = (
  searchText?: string,
  journalTypes?: JournalType[],
  favoritesOnly?: boolean,
  journalIds?: string[],
  enabled = true,
): { journals: IJournal[]; isLoading: boolean } => {
  const { data: journals, isLoading } = useQuery<IJournal[]>({
    enabled: enabled,

    queryKey: queryKeysFactory.journals(
      searchText,
      journalTypes,
      favoritesOnly,
      journalIds,
    ),

    queryFn: () =>
      ServerApi.getJournals(
        searchText,
        journalTypes,
        favoritesOnly,
        journalIds,
      ),
  });

  return { journals: journals ?? [], isLoading };
};
