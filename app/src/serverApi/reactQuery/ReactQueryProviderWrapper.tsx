import { defaultShouldDehydrateQuery } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import React from "react";
import { buildInfo } from "../../env/buildInfo";
import { useAppContext } from "../../AppContext";
import { queryKeysFactory } from "./queryKeysFactory";
import { getPersistedCacheBuster } from "./getPersistedCacheBuster";
import { oneDay, persister, queryClient } from "./queryClient";

export const ReactQueryProviderWrapper: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  // Always rendered inside AppContextProvider, so the authenticated user is
  // available here.
  const { user } = useAppContext();

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: oneDay,
        buster: getPersistedCacheBuster(buildInfo, user?.id),
        // The whole cache is serialized and written whenever something in it
        // changes, so it should hold nothing that is of no use after a reload.
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            defaultShouldDehydrateQuery(query) &&
            queryKeysFactory.isWorthPersisting(query.queryKey),
        },
      }}
    >
      {children}
      <ReactQueryDevtools initialIsOpen={false} buttonPosition="bottom-left" />
    </PersistQueryClientProvider>
  );
};
