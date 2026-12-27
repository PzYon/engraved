import { useQuery } from "@tanstack/react-query";
import { ServerApi } from "../../ServerApi";
import { queryKeysFactory } from "../queryKeysFactory";

// The entry of a timer that is still running, or null if there is none.
export const useActiveEntryQuery = (journalId: string, enabled = true) => {
  const {
    data: activeEntry,
    isFetching,
    isFetchedAfterMount,
  } = useQuery({
    queryKey: queryKeysFactory.activeEntry(journalId),
    queryFn: () => ServerApi.getActiveEntry(journalId),
    enabled,
  });

  return {
    activeEntry,
    // What is cached might be from before the timer was started or stopped.
    isChecking: isFetching && !isFetchedAfterMount,
  };
};
