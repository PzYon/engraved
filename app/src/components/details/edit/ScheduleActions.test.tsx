import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { UseMutationResult } from "@tanstack/react-query";
import { ScheduleActions } from "./ScheduleActions";
import { ISchedule } from "../../../serverApi/ISchedule";
import { IEntry } from "../../../serverApi/IEntry";
import { IJournal } from "../../../serverApi/IJournal";
import { ICommandResult } from "../../../serverApi/ICommandResult";
import { IScheduleDefinition } from "../../../serverApi/IScheduleDefinition";

const closeAction = vi.fn();
const openAction = vi.fn();
const mutate = vi.fn();

vi.mock("../../common/actions/searchParamHooks", () => ({
  useItemAction: () => ({ closeAction, openAction }),
  getItemActionQueryParams: () => ({}),
}));

vi.mock("../../overview/overviewList/OverviewListContext", () => ({
  useOverviewListContext: () => ({ keepFocusAtIndex: vi.fn() }),
}));

vi.mock("../../overview/scheduled/ScheduledInfo", () => ({
  ScheduledInfo: () => <span>in 2 days</span>,
}));

const now = new Date(2026, 11, 27, 9, 0); // sunday

const recurringSchedule: ISchedule = {
  nextOccurrence: new Date(2026, 11, 29, 10, 0).toISOString(),
  recurrence: { dateString: "tue at 10:00" },
};

const renderActions = (
  isRecurring: boolean,
  entity: { entry?: IEntry; journal?: IJournal } = {
    entry: { id: "entry-id", parentId: "journal-id" } as IEntry,
  },
) =>
  render(
    <ScheduleActions
      hasSchedule={true}
      isRecurring={isRecurring}
      schedule={isRecurring ? recurringSchedule : { nextOccurrence: "x" }}
      {...entity}
      modifyScheduleMutation={
        { mutate } as unknown as UseMutationResult<
          ICommandResult,
          Error,
          IScheduleDefinition,
          unknown
        >
      }
    />,
  );

describe("ScheduleActions", () => {
  beforeEach(() => {
    closeAction.mockClear();
    openAction.mockClear();
    mutate.mockClear();
    vi.useFakeTimers({ now });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("offers to remove the schedule of a recurring entry", () => {
    renderActions(true);

    fireEvent.click(screen.getByRole("button", { name: "Remove schedule" }));

    expect(mutate).toHaveBeenCalledWith({
      nextOccurrence: null,
      onClickUrl: null,
    });
    expect(closeAction).toHaveBeenCalled();
  });

  it("does not offer to clear the schedule of a non-recurring entry", () => {
    renderActions(false);

    expect(
      screen.getByRole("button", { name: "Mark entry as done" }),
    ).toBeDefined();
    expect(
      screen.queryByRole("button", { name: "Remove schedule" }),
    ).toBeNull();
  });

  it.each([true, false])(
    "opens the delete action of an entry (recurring: %s)",
    (isRecurring) => {
      renderActions(isRecurring);

      fireEvent.click(screen.getByRole("button", { name: "Delete entry" }));

      expect(openAction).toHaveBeenCalledWith("delete", "entry-id");
      expect(mutate).not.toHaveBeenCalled();
    },
  );

  it("does not offer to delete a journal", () => {
    renderActions(false, { journal: { id: "journal-id" } as IJournal });

    expect(screen.queryByRole("button", { name: /Delete/ })).toBeNull();
  });

  it("moves an upcoming recurring entry past the completed occurrence", () => {
    renderActions(true);

    fireEvent.click(
      screen.getByRole("button", { name: /Mark entry as done.*Next:/ }),
    );

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        nextOccurrence: new Date(2027, 0, 5, 10, 0),
        recurrence: recurringSchedule.recurrence,
      }),
    );
    expect(closeAction).toHaveBeenCalled();
  });
});
