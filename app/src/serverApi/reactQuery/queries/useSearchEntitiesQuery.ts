import { ISearchEntitiesParams, queryKeysFactory } from "../queryKeysFactory";
import { ServerApi } from "../../ServerApi";
import {
  keepPreviousData,
  useQuery,
  UseQueryOptions,
} from "@tanstack/react-query";
import { ISearchEntitiesResult } from "../../ISearchEntitiesResult";

export const useSearchEntitiesQuery = (
  params: ISearchEntitiesParams,
  placeholderData?: (
    previousData: ISearchEntitiesResult | undefined,
  ) => ISearchEntitiesResult | undefined,
) => {
  const options: UseQueryOptions<ISearchEntitiesResult> = {
    queryKey: queryKeysFactory.entities(params),

    queryFn: (context) =>
      params.executeWithoutConditions || params.searchText
        ? ServerApi.searchEntities(
            params.searchText ?? "",
            params.scheduledOnly ?? false,
            params.onlyEntriesOfTypes ?? [],
            params.onlyConsiderTitle ?? false,
            // Aborts the search for a text that has been changed since. Only
            // read for those, as reading it is what makes React Query drop a
            // request nobody waits for anymore: the scheduled items are worth
            // caching even when the page has been left in the meantime.
            params.searchText ? context.signal : undefined,
          )
        : Promise.resolve({} as ISearchEntitiesResult),

    placeholderData: placeholderData ?? keepPreviousData,
  };

  const {
    data: result,
    isFetching,
    dataUpdatedAt,
  } = useQuery<ISearchEntitiesResult>(options);

  return { data: result, isFetching, dataUpdatedAt };
};
