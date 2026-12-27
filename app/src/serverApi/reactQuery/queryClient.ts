import { QueryClient } from "@tanstack/react-query";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { del, get, set } from "idb-keyval";

// Keep cached data around long enough to be persisted and restored across
// reloads (queries are garbage-collected after gcTime, and only live queries
// get persisted). One day matches the persister maxAge below.
export const oneDay = 1000 * 60 * 60 * 24;

const startedAt = Date.now();

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // However fresh: a scrap may have been changed in another tab or on another
      // device in the meantime, and without noticing, the next save would
      // overwrite that.
      refetchOnWindowFocus: "always",
      refetchOnReconnect: false,
      // Throwing replaces what is on screen, so not when there is still
      // something cached to show.
      throwOnError: (_, query) => query.state.data === undefined,
      // Moving back and forth between pages does not load the same again each
      // time. Not for what is restored after a reload, though: it is persisted
      // with a delay, so the latest changes might be missing.
      staleTime: (query) =>
        query.state.dataUpdatedAt < startedAt ? 0 : 10 * 1000,
      gcTime: oneDay,
      placeholderData: (d: unknown) => d,
    },
    mutations: {
      // What was entered stays on screen, so it can be tried again. The
      // mutations report their errors themselves (see getErrorAlert).
      throwOnError: false,
    },
  },
});

// Phase 0 (local-first): persist the React Query cache to IndexedDB so the app
// shows the last-seen data on reload and while offline. This is read-only
// caching - offline writes / sync come in later phases.
export const persister = createAsyncStoragePersister({
  key: "engraved-query-cache",
  storage: {
    getItem: async (key) => (await get<string>(key)) ?? null,
    setItem: (key, value) => set(key, value),
    removeItem: (key) => del(key),
  },
});

// For signing out: nothing of the previous user may be shown after a reload.
export async function clearQueryCache(): Promise<void> {
  queryClient.clear();
  await persister.removeClient();
}
