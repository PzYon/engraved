import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { queryKeysFactory } from "./queryKeysFactory";
import { useJournalQuery } from "./queries/useJournalQuery";
import { useJournalsQuery } from "./queries/useJournalsQuery";
import { useAddJournalMutation } from "./mutations/useAddJournalMutation";
import { useAddJournalToFavoritesMutation } from "./mutations/useAddJournalToFavoritesMutation";
import { useDeleteEntryMutation } from "./mutations/useDeleteEntryMutation";
import { useDeleteJournalMutation } from "./mutations/useDeleteJournalMutation";
import { useEditJournalMutation } from "./mutations/useEditJournalMutation";
import { useModifyJournalPermissionsMutation } from "./mutations/useModifyJournalPermissionsMutation";
import { useMoveEntryMutation } from "./mutations/useMoveEntryMutation";
import { useRemoveJournalFromFavoritesMutation } from "./mutations/useRemoveJournalFromFavoritesMutation";
import { ServerApi } from "../ServerApi";
import { IJournal } from "../IJournal";
import { IUser } from "../IUser";
import { JournalType } from "../JournalType";

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ setAppAlert: vi.fn(), setUser: vi.fn() }),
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
      favorites: queryKeysFactory.journals(undefined, [], true),
      "searched journals": queryKeysFactory.journals("text"),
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
      scheduled: queryKeysFactory.entities("", true, [], true),
    };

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
      vi.spyOn(ServerApi, "getCurrentUser").mockResolvedValue({} as IUser);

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
          const { mutateAsync } = useDeleteEntryMutation(journalId, "entry-id");
          return () => mutateAsync();
        },
      ],
      [
        "moving an entry",
        () => {
          const { mutateAsync } = useMoveEntryMutation("entry-id", journalId);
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
        "adding a favorite",
        () => {
          const { mutateAsync } = useAddJournalToFavoritesMutation(journalId);
          return () => mutateAsync();
        },
      ],
      [
        "removing a favorite",
        () => {
          const { mutateAsync } =
            useRemoveJournalFromFavoritesMutation(journalId);
          return () => mutateAsync();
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
      queryClient.setQueryData(queryKeysFactory.journals("text"), [listed]);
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
          useJournalsQuery("text");
          return useJournalQuery(journalId);
        },
        { wrapper },
      );

      expect(result.current).toEqual(loaded);
    });
  });
});
