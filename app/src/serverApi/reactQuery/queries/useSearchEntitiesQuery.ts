import { queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import {
  keepPreviousData,
  useQuery,
  UseQueryOptions,
} from "@tanstack/react-query";
import { ISearchEntitiesResult } from "../../ISearchEntitiesResult";
import { JournalType } from "../../JournalType";

export const useSearchEntitiesQuery = (
  searchText?: string,
  scheduledOnly?: boolean,
  onlyEntriesOfTypes?: JournalType[],
  executeWithoutConditions?: boolean,
  onlyConsiderTitle?: boolean,
  placeholderData?: (
    previousData: ISearchEntitiesResult | undefined,
  ) => ISearchEntitiesResult | undefined,
) => {
  const options: UseQueryOptions<ISearchEntitiesResult> = {
    queryKey: queryKeysFactory.entities(
      searchText,
      scheduledOnly,
      onlyEntriesOfTypes,
      executeWithoutConditions,
      onlyConsiderTitle,
    ),

    queryFn: (context) =>
      executeWithoutConditions || searchText
        ? ServerApi.searchEntities(
            searchText ?? "",
            scheduledOnly ?? false,
            onlyEntriesOfTypes ?? [],
            onlyConsiderTitle ?? false,
            // Aborts the search for a text that has been changed since. Only
            // read for those, as reading it is what makes React Query drop a
            // request nobody waits for anymore: the scheduled items are worth
            // caching even when the page has been left in the meantime.
            searchText ? context.signal : undefined,
          )
        : Promise.resolve({} as ISearchEntitiesResult),

    placeholderData: placeholderData ?? keepPreviousData,
  };

  const { data: result, isFetching } = useQuery<ISearchEntitiesResult>(options);

  return { data: result, isFetching };
};
