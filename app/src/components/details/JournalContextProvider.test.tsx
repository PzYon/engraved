import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { JournalContextProvider } from "./JournalContextProvider";
import { useJournalContext } from "./JournalContext";
import { ServerApi } from "../../serverApi/ServerApi";
import { IJournal } from "../../serverApi/IJournal";
import { IEntry } from "../../serverApi/IEntry";
import { JournalType } from "../../serverApi/JournalType";
import { queryKeysFactory } from "../../serverApi/reactQuery/queryKeysFactory";
import { createDateConditions } from "./filters/createDateConditions";
import { DateFilterConfig } from "./edit/DateFilterConfig";

vi.mock("../../AppContext", () => ({
  useAppContext: () => ({ setAppAlert: vi.fn() }),
}));

function ContextReader({
  onContext,
}: {
  onContext: (ctx: ReturnType<typeof useJournalContext>) => void;
}) {
  onContext(useJournalContext());
  return null;
}

describe("JournalContextProvider", () => {
  const entries = [{ id: "entry-id", dateTime: "2026-10-09T12:00:00" }];

  const lastHalfYear: DateFilterConfig = { dateType: "relative", value: 180 };

  const scrapsJournal = {
    id: "journal-id",
    type: JournalType.Scraps,
  } as IJournal;

  const filteredJournal = {
    id: "journal-id",
    type: JournalType.Gauge,
    customProps: { uiSettings: JSON.stringify({ dateFilter: lastHalfYear }) },
  } as IJournal;

  const getJournal = vi.spyOn(ServerApi, "getJournal");
  const getJournalEntries = vi.spyOn(ServerApi, "getJournalEntries");

  beforeEach(() => {
    getJournal.mockReset().mockResolvedValue(scrapsJournal);
    getJournalEntries.mockReset().mockResolvedValue(entries as IEntry[]);
  });

  function renderProvider({
    needsEntries = true,
    queryClient = new QueryClient(),
  } = {}) {
    const contexts: ReturnType<typeof useJournalContext>[] = [];

    render(
      <QueryClientProvider client={queryClient}>
        <JournalContextProvider
          journalId="journal-id"
          needsEntries={needsEntries}
        >
          <ContextReader onContext={(c) => contexts.push(c)} />
        </JournalContextProvider>
      </QueryClientProvider>,
    );

    return { contexts, getContext: () => contexts[contexts.length - 1] };
  }

  it("does not load entries before the journal is known", async () => {
    getJournal.mockReturnValue(new Promise(() => {}));

    const { getContext } = renderProvider();

    await waitFor(() => expect(getJournal).toHaveBeenCalled());

    expect(getJournalEntries).not.toHaveBeenCalled();
    expect(getContext().entries).toEqual([]);
    expect(getContext().dateConditions).toEqual({});
  });

  it("does not load entries when they are not needed", async () => {
    const { getContext } = renderProvider({ needsEntries: false });

    await waitFor(() => expect(getContext().journal).toBeDefined());

    expect(getJournalEntries).not.toHaveBeenCalled();
  });

  it("loads all entries once when the journal has no date filter", async () => {
    const { getContext } = renderProvider();

    await waitFor(() => expect(getContext().entries).toEqual(entries));

    expect(getJournalEntries).toHaveBeenCalledTimes(1);
    expect(getJournalEntries).toHaveBeenCalledWith("journal-id", {}, {}, "");
  });

  it("loads entries once, with the date filter of the journal", async () => {
    getJournal.mockResolvedValue(filteredJournal);

    const { getContext } = renderProvider();

    await waitFor(() => expect(getContext().entries).toEqual(entries));

    // What the page does once it is mounted, which must not load them again.
    act(() =>
      getContext().setDateConditions(
        createDateConditions(lastHalfYear, new Date()),
      ),
    );

    expect(getJournalEntries).toHaveBeenCalledTimes(1);
    expect(getJournalEntries).toHaveBeenCalledWith(
      "journal-id",
      {},
      createDateConditions(lastHalfYear, new Date()),
      "",
    );
  });

  it("loads entries with the date conditions that were selected", async () => {
    getJournal.mockResolvedValue(filteredJournal);

    const { getContext } = renderProvider();
    const dateConditions = {
      from: new Date(2026, 3, 12),
      to: new Date(2026, 9, 9),
    };

    await waitFor(() => expect(getContext().entries).toEqual(entries));

    act(() => getContext().setDateConditions(dateConditions));

    await waitFor(() =>
      expect(getJournalEntries).toHaveBeenLastCalledWith(
        "journal-id",
        {},
        dateConditions,
        "",
      ),
    );
    expect(getContext().dateConditions).toEqual(dateConditions);
  });

  it("has cached entries in the very first render", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(
      queryKeysFactory.journal("journal-id"),
      filteredJournal,
    );
    queryClient.setQueryData(
      queryKeysFactory.journalEntries(
        "journal-id",
        createDateConditions(lastHalfYear, new Date()),
        {},
        "",
      ),
      entries,
    );

    const { contexts } = renderProvider({ queryClient });

    expect(contexts[0].entries).toEqual(entries);
  });
});
