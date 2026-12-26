import { QueryClient } from "@tanstack/react-query";
import { queryKeysFactory } from "../queryKeysFactory";

// For whatever changes a journal or an entry: both show up in many lists, each
// cached per filter, and any of those can be on screen. Only the queries in use
// are loaded again right away.
export async function invalidateJournalsAndEntities(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeysFactory.prefixes.journals(),
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeysFactory.prefixes.entities(),
    }),
  ]);
}
