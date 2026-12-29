import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryKeysFactory } from "./queryKeysFactory";
import { useJournalQuery } from "./queries/useJournalQuery";
import { useJournalsQuery } from "./queries/useJournalsQuery";
import { useAddJournalMutation } from "./mutations/useAddJournalMutation";
import { useDeleteEntryMutation } from "./mutations/useDeleteEntryMutation";
import { useDeleteJournalMutation } from "./mutations/useDeleteJournalMutation";
import { useEditJournalMutation } from "./mutations/useEditJournalMutation";
import { useModifyJournalPermissionsMutation } from "./mutations/useModifyJournalPermissionsMutation";
import { useMoveEntryMutation } from "./mutations/useMoveEntryMutation";
import { useSetFavoriteMutation } from "./mutations/useSetFavoriteMutation";
import { ServerApi } from "../ServerApi";
import { IJournal } from "../IJournal";
import { JournalType } from "../JournalType";

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ setAppAlert: vi.fn(), reloadUser: vi.fn() }),
}));

const journalId = "journal-id";

describe("cache consistency", () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.restoreAllMocks();
    queryClient = new QueryClient();
  });

  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );

  describe("invalidation", () => {
    const journalLists = {
      "all journals": queryKeysFactory.journals(),
      favorites: queryKeysFactory.journals({ favoritesOnly: true }),
      "searched journals": queryKeysFactory.journals({ searchText: "text" }),
    };

    const everything = {
      ...journalLists,
      journal: queryKeysFactory.journal(journalId),
      "filtered entries": queryKeysFactory.journalEntries(
        journalId,
        {},
        {},
        "text",
      ),
      "all entries": queryKeysFactory.entries(),
      "searched entries": queryKeysFactory.entries("text"),
      scheduled: queryKeysFactory.entities({
        scheduledOnly: true,
        executeWithoutConditions: true,
      }),
      "related items": queryKeysFactory.relatedEntities("entry-id", "Entry"),
    };

    it.each<[string, () => () => Promise<unknown>]>([
      [
        "an entry",
        () => {
          const { mutateAsync } = useDeleteEntryMutation("entry-id");
          return () => mutateAsync();
        },
      ],
      [
        "a journal",
        () => {
          const { mutateAsync } = useDeleteJournalMutation(journalId, vi.fn());
          return () => mutateAsync();
        },
      ],
    ])("covers the deleted entries after deleting %s", async (_, useMutate) => {
      const queryKey = queryKeysFactory.deletedEntries();
      queryClient.setQueryData(queryKey, []);

      await getInvalidatedBy(useMutate);

      expect(queryClient.getQueryState(queryKey)?.isInvalidated).toBe(true);
    });

    async function getInvalidatedBy(
      useMutate: () => () => Promise<unknown>,
    ): Promise<string[]> {
      for (const method of [
        "addJournal",
        "addJournalToFavorites",
        "removeJournalFromFavorites",
        "deleteEntry",
        "deleteJournal",
        "editJournal",
        "modifyJournalPermissions",
        "moveEntry",
      ] as const) {
        vi.spyOn(ServerApi, method).mockResolvedValue({ entityId: "id" });
      }

      Object.values(everything).forEach((key) =>
        queryClient.setQueryData(key, []),
      );

      const { result } = renderHook(useMutate, { wrapper });
      await act(() => result.current());

      return Object.entries(everything)
        .filter(([, key]) => queryClient.getQueryState(key)?.isInvalidated)
        .map(([name]) => name);
    }

    it.each<[string, () => () => Promise<unknown>]>([
      [
        "adding a journal",
        () => {
          const { mutateAsync } = useAddJournalMutation(
            "name",
            "",
            JournalType.Gauge,
            async () => {},
          );
          return () => mutateAsync();
        },
      ],
      [
        "deleting a journal",
        () => {
          const { mutateAsync } = useDeleteJournalMutation(journalId, vi.fn());
          return () => mutateAsync();
        },
      ],
      [
        "editing a journal",
        () => {
          const { mutateAsync } = useEditJournalMutation(journalId);
          return () => mutateAsync({ journal: {} as IJournal });
        },
      ],
      [
        "modifying permissions",
        () => {
          const { mutateAsync } =
            useModifyJournalPermissionsMutation(journalId);
          return () => mutateAsync({ newPermissions: {} });
        },
      ],
      [
        "deleting an entry",
        () => {
          const { mutateAsync } = useDeleteEntryMutation("entry-id");
          return () => mutateAsync();
        },
      ],
      [
        "moving an entry",
        () => {
          const { mutateAsync } = useMoveEntryMutation("entry-id");
          return () => mutateAsync({ targetJournalId: "other-id" });
        },
      ],
    ])("covers every list after %s", async (_, useMutate) => {
      expect(await getInvalidatedBy(useMutate)).toEqual(
        Object.keys(everything),
      );
    });

    it.each<[string, () => () => Promise<unknown>]>([
      [
        "adding a favorite",
        () => {
          const { mutateAsync } = useSetFavoriteMutation(journalId);
          return () => mutateAsync({ isFavorite: true });
        },
      ],
      [
        "removing a favorite",
        () => {
          const { mutateAsync } = useSetFavoriteMutation(journalId);
          return () => mutateAsync({ isFavorite: false });
        },
      ],
    ])("covers only the lists of journals after %s", async (_, useMutate) => {
      expect(await getInvalidatedBy(useMutate)).toEqual(
        Object.keys(journalLists),
      );
    });
  });

  describe("a journal that is also in a list", () => {
    const listed = { id: journalId, name: "listed" } as IJournal;

    beforeEach(() => {
      queryClient.setQueryData(
        queryKeysFactory.journals({ searchText: "text" }),
        [listed],
      );
      // never answers, so only what is cached can be seen
      vi.spyOn(ServerApi, "getJournal").mockReturnValue(new Promise(() => {}));
      vi.spyOn(ServerApi, "getJournals").mockReturnValue(new Promise(() => {}));
    });

    it("is shown from there until it is loaded", () => {
      const { result } = renderHook(() => useJournalQuery(journalId), {
        wrapper,
      });

      expect(result.current).toEqual(listed);
    });

    it("is not replaced by the one in the list once it is loaded", () => {
      const loaded = { id: journalId, name: "loaded" } as IJournal;
      queryClient.setQueryData(queryKeysFactory.journal(journalId), loaded);

      const { result } = renderHook(
        () => {
          useJournalsQuery({ searchText: "text" });
          return useJournalQuery(journalId);
        },
        { wrapper },
      );

      expect(result.current).toEqual(loaded);
    });
  });
});
