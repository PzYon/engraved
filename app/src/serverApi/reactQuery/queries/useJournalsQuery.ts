import { useQuery } from "@tanstack/react-query";
import { IJournal } from "../../IJournal";
import { IJournalsParams, queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";

export const useJournalsQuery = (
  params: IJournalsParams,
  enabled = true,
): IJournal[] => useJournalsQueryWithState(params, enabled).journals;

export const useJournalsQueryWithState = (
  params: IJournalsParams,
  enabled = true,
): { journals: IJournal[]; isLoading: boolean } => {
  const { data: journals, isLoading } = useQuery<IJournal[]>({
    enabled,

    queryKey: queryKeysFactory.journals(params),

    queryFn: () =>
      ServerApi.getJournals(
        params.searchText,
        params.journalTypes,
        params.favoritesOnly,
        params.journalIds,
      ),
  });

  return { journals: journals ?? [], isLoading };
};
