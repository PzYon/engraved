import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./queryClient";
import { queryKeysFactory } from "./queryKeysFactory";
import { useJournalQuery } from "./queries/useJournalQuery";
import { useMoveEntryMutation } from "./mutations/useMoveEntryMutation";
import { useDeleteEntryMutation } from "./mutations/useDeleteEntryMutation";
import { AppErrorBoundaryClass } from "../../components/errorHandling/AppErrorBoundaryClass";
import { ServerApi } from "../ServerApi";
import { IJournal } from "../IJournal";

const { setAppAlert } = vi.hoisted(() => ({ setAppAlert: vi.fn() }));

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ setAppAlert }),
}));

vi.mock("../../util/appInsights", () => ({
  logExceptionToAppInsights: vi.fn(),
}));

const setError = vi.fn();

const renderInApp = (children: React.ReactNode) =>
  render(
    <QueryClientProvider client={queryClient}>
      <AppErrorBoundaryClass setError={setError}>
        {children}
      </AppErrorBoundaryClass>
    </QueryClientProvider>,
  );

describe("error handling of the query client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    setAppAlert.mockReset();
    setError.mockReset();
    queryClient.clear();
    queryClient.setQueryDefaults(queryKeysFactory.prefixes.journals(), {
      retry: false,
    });
    // React logs what an error boundary catches
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  const Journal = () => <p>journal: {useJournalQuery("journal-id")?.name}</p>;

  it("keeps showing cached data when loading it again fails", async () => {
    const getJournal = vi
      .spyOn(ServerApi, "getJournal")
      .mockResolvedValue({ id: "journal-id", name: "cached" } as IJournal);

    renderInApp(<Journal />);
    await screen.findByText("journal: cached");

    getJournal.mockRejectedValue(new Error("500"));
    await act(() => queryClient.invalidateQueries());

    expect(
      queryClient.getQueryState(queryKeysFactory.journal("journal-id"))?.status,
    ).toBe("error");
    expect(screen.getByText("journal: cached")).toBeDefined();
    expect(setError).not.toHaveBeenCalled();
  });

  it("throws when there is nothing cached to show", async () => {
    vi.spyOn(ServerApi, "getJournal").mockRejectedValue(new Error("500"));

    renderInApp(<Journal />);

    await waitFor(() => expect(setError).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(/journal:/)).toBeNull();
  });

  it.each([
    [
      "moving an entry",
      "Failed to move entry",
      () => {
        vi.spyOn(ServerApi, "moveEntry").mockRejectedValue(new Error("500"));
        const { mutate } = useMoveEntryMutation("entry-id", "journal-id");
        return () => mutate({ targetJournalId: "other-id" });
      },
    ],
    [
      "deleting an entry",
      "Failed to delete entry",
      () => {
        vi.spyOn(ServerApi, "deleteEntry").mockRejectedValue(new Error("500"));
        const { mutate } = useDeleteEntryMutation("journal-id", "entry-id");
        return () => mutate();
      },
    ],
  ])(
    "reports once and keeps the page when %s fails",
    async (_, title, useFailingMutation) => {
      const Form = () => <button onClick={useFailingMutation()}>go</button>;

      renderInApp(<Form />);
      act(() => screen.getByText("go").click());

      await waitFor(() =>
        expect(setAppAlert).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ title, type: "error" }),
        ),
      );
      expect(screen.getByText("go")).toBeDefined();
      expect(setError).not.toHaveBeenCalled();
    },
  );
});
