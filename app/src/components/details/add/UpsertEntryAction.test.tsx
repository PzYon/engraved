import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { UpsertEntryAction } from "./UpsertEntryAction";
import { ServerApi } from "../../../serverApi/ServerApi";
import { queryKeysFactory } from "../../../serverApi/reactQuery/queryKeysFactory";
import { JournalType } from "../../../serverApi/JournalType";
import { IJournal } from "../../../serverApi/IJournal";
import { IEntry } from "../../../serverApi/IEntry";
import { ITimerEntry } from "../../../serverApi/ITimerEntry";

vi.mock("../../common/actions/searchParamHooks", () => ({
  useItemAction: () => ({ closeAction: vi.fn() }),
}));

vi.mock(
  "../../../serverApi/reactQuery/mutations/useUpsertEntryMutation",
  () => ({ useUpsertEntryMutation: () => ({ mutate: vi.fn() }) }),
);

vi.mock("../scraps/Scrap", () => ({ Scrap: () => null }));

const timer = { id: "timer-id", type: JournalType.Timer } as IJournal;
const gauge = { id: "gauge-id", type: JournalType.Gauge } as IJournal;

const running = {
  id: "running-id",
  parentId: "timer-id",
  dateTime: "2026-12-27T08:00:00Z",
  startDate: "2026-12-27T08:00:00Z",
} as ITimerEntry;

describe("UpsertEntryAction", () => {
  let queryClient: QueryClient;

  const getJournal = vi.spyOn(ServerApi, "getJournal");
  const getActiveEntry = vi.spyOn(ServerApi, "getActiveEntry");

  beforeEach(() => {
    queryClient = new QueryClient();
    getJournal.mockReset();
    getActiveEntry.mockReset();
  });

  const renderAction = (props: { journal?: IJournal; entry?: IEntry }) =>
    render(
      <QueryClientProvider client={queryClient}>
        <UpsertEntryAction {...props} />
      </QueryClientProvider>,
    );

  const getCachedKeys = () =>
    queryClient
      .getQueryCache()
      .getAll()
      .map((q) => q.queryKey);

  it("loads nothing to add an entry to a journal other than a timer", () => {
    renderAction({ journal: gauge });

    expect(screen.getByText("Add entry")).toBeDefined();
    expect(getCachedKeys()).toEqual([]);
  });

  it("loads the journal of an edited entry into the cache of journals", async () => {
    getJournal.mockResolvedValue(gauge);

    renderAction({
      entry: {
        id: "entry-id",
        parentId: "gauge-id",
        notes: "my notes",
      } as IEntry,
    });

    expect(await screen.findByText("Update entry")).toBeDefined();
    expect(screen.getByDisplayValue("my notes")).toBeDefined();
    expect(getCachedKeys()).toEqual([queryKeysFactory.journal("gauge-id")]);
  });

  it("stops a running timer", async () => {
    getActiveEntry.mockResolvedValue(running);

    renderAction({ journal: timer });

    expect(await screen.findByText("Stop")).toBeDefined();
    expect(getCachedKeys()).toEqual([queryKeysFactory.activeEntry("timer-id")]);
  });

  it("does not offer to start a timer because of what is cached", async () => {
    queryClient.setQueryData(queryKeysFactory.activeEntry("timer-id"), null);

    let answer: (entry: IEntry) => void;
    getActiveEntry.mockReturnValue(new Promise((r) => (answer = r)));

    renderAction({ journal: timer });

    expect(screen.queryByRole("button")).toBeNull();

    await act(async () => answer(running));

    expect(await screen.findByText("Stop")).toBeDefined();
  });
});
