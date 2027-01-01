import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReactNode } from "react";
import { EntriesAgenda } from "./EntriesAgenda";
import { IAction } from "../../common/actions/IAction";
import { IEntry } from "../../../serverApi/IEntry";
import { IJournal } from "../../../serverApi/IJournal";
import { ITimerEntry } from "../../../serverApi/ITimerEntry";
import { JournalType } from "../../../serverApi/JournalType";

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

vi.mock("../../overview/overviewList/OverviewList", () => ({
  OverviewList: ({
    items,
    renderItem,
  }: {
    items: IEntry[];
    renderItem: (item: IEntry) => ReactNode;
  }) => items.map((item) => <div key={item.id}>{renderItem(item)}</div>),
}));

const timer = { id: "timer-id", type: JournalType.Timer } as IJournal;

const running = {
  id: "running-id",
  dateTime: "2026-12-27T08:00:00Z",
  startDate: "2026-12-27T08:00:00Z",
} as ITimerEntry;

const stopped = {
  id: "stopped-id",
  dateTime: "2026-12-26T08:00:00Z",
  startDate: "2026-12-26T08:00:00Z",
  endDate: "2026-12-26T09:00:00Z",
} as ITimerEntry;

describe("EntriesAgenda", () => {
  it("offers to stop only the timer that is running", () => {
    render(
      <EntriesAgenda
        journal={timer}
        entries={[running, stopped]}
        showStreak={false}
      />,
    );

    expect(
      screen.getAllByTestId("entry-actions").map((e) => e.textContent),
    ).toEqual(["Stop timer, Delete entry", "Edit entry, Delete entry"]);
  });
});
