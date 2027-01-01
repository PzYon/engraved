import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { EntriesTable } from "./EntriesTable";
import { IAction } from "../../common/actions/IAction";
import { IJournal } from "../../../serverApi/IJournal";
import { ITimerEntry } from "../../../serverApi/ITimerEntry";
import { JournalType } from "../../../serverApi/JournalType";

vi.mock("../../common/actions/ActionIconButton", () => ({
  ActionIconButton: () => null,
}));

vi.mock("../../common/actions/ActionIconButtonGroup", () => ({
  ActionIconButtonGroup: ({ actions }: { actions: IAction[] }) => (
    <span data-testid="entry-actions">
      {actions.map((a) => a.label).join(", ")}
    </span>
  ),
}));

vi.mock("../../common/entries/EntrySubRoutes", () => ({
  EntrySubRoutes: () => null,
}));

vi.mock("./TotalValue", () => ({ TotalValue: () => null }));
vi.mock("./Streak", () => ({ Streak: () => null }));

const timer = { id: "timer-id", type: JournalType.Timer } as IJournal;

const running = {
  id: "running-id",
  startDate: "2026-12-27T08:00:00Z",
} as ITimerEntry;

const stopped = {
  id: "stopped-id",
  startDate: "2026-12-26T08:00:00Z",
  endDate: "2026-12-26T09:00:00Z",
} as ITimerEntry;

describe("EntriesTable", () => {
  it("offers to stop only the timer that is running", () => {
    render(
      <EntriesTable
        journal={timer}
        entries={[running, stopped]}
        showGroupTotals={false}
        showAddNewEntryRow={false}
        aggregationMode="sum"
        setAggregationMode={vi.fn()}
        dateConditions={{}}
      />,
    );

    expect(
      screen.getAllByTestId("entry-actions").map((e) => e.textContent),
    ).toEqual(["Stop timer, Delete entry", "Edit entry, Delete entry"]);
  });
});
