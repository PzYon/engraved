import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DueSchedulesBubble } from "./DueSchedulesBubble";
import { IDueSchedules } from "./useDueSchedules";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { JournalType } from "../../../serverApi/JournalType";
import { subDays } from "date-fns";

vi.mock("@tanstack/react-router", async () => {
  const { forwardRef } = await import("react");
  return {
    Link: forwardRef<
      HTMLAnchorElement,
      React.ComponentProps<"a"> & { to: string; search?: object }
    >(({ to, ...props }, ref) => {
      // "search" is a router prop, not a valid anchor attribute
      delete props.search;
      return <a ref={ref} href={to} {...props} />;
    }),
    useNavigate: () => vi.fn(),
  };
});

const dueSchedules = vi.hoisted((): IDueSchedules => ({
  overdue: [],
  dueToday: [],
  journals: [],
}));

vi.mock("./useDueSchedules", () => ({
  useDueSchedules: () => dueSchedules,
}));

vi.mock("../../../AppContext", () => ({
  useAppContext: () => ({ user: { id: "user-1" } }),
}));

const canHover = vi.hoisted(() => ({ value: true }));

vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => canHover.value,
}));

const items = (...titles: string[]): ISearchResultEntity[] =>
  titles.map((title, i) => ({
    entityType: "Entry",
    entity: {
      id: `id-${i}`,
      title,
      parentId: "journal-1",
      schedules: {
        "user-1": { nextOccurrence: subDays(new Date(), 2).toISOString() },
      },
    },
  }));

// longer than the tooltip's exit transition, after which a closed preview is gone
const waitForTooltipTransition = () =>
  new Promise((resolve) => setTimeout(resolve, 500));

describe("DueSchedulesBubble", () => {
  beforeEach(() => {
    dueSchedules.overdue = [];
    dueSchedules.dueToday = [];
    dueSchedules.journals = [];
    canHover.value = true;
  });

  it("renders nothing when nothing is overdue or due today", () => {
    const { container } = render(<DueSchedulesBubble />);

    expect(container.innerHTML).toBe("");
  });

  it("shows each count as a link to the scheduled page", () => {
    dueSchedules.overdue = items("a", "b", "c");
    dueSchedules.dueToday = items("d");

    render(<DueSchedulesBubble />);

    const overdue = screen.getByRole("link", { name: "3 overdue" });
    expect(overdue.getAttribute("href")).toBe("/scheduled");
    expect(overdue.textContent).toBe("3");

    const dueToday = screen.getByRole("link", { name: "1 due today" });
    expect(dueToday.getAttribute("href")).toBe("/scheduled");
    expect(dueToday.textContent).toBe("1");
  });

  it("only shows the counts that are non-zero", () => {
    dueSchedules.dueToday = items("a", "b");

    render(<DueSchedulesBubble />);

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link").textContent).toBe("2");
  });

  it("previews the titles on hover and navigates on click", async () => {
    dueSchedules.overdue = items("Pay bills", "Call mom");

    render(<DueSchedulesBubble />);
    const link = screen.getByRole("link", { name: "2 overdue" });

    fireEvent.mouseOver(link);

    expect(await screen.findByText("Pay bills")).toBeTruthy();
    expect(screen.getByText("Call mom")).toBeTruthy();
    expect(fireEvent.click(link)).toBe(true);
  });

  it("previews the titles on the first tap and navigates on the second when hover is unavailable", async () => {
    canHover.value = false;
    dueSchedules.dueToday = items("Water plants");

    render(<DueSchedulesBubble />);
    const link = screen.getByRole("link", { name: "1 due today" });

    fireEvent.mouseOver(link);
    expect(screen.queryByText("Water plants")).toBeNull();

    // fireEvent returns false when the default action (navigation) was prevented
    expect(fireEvent.click(link)).toBe(false);
    expect(await screen.findByText("Water plants")).toBeTruthy();

    expect(fireEvent.click(link)).toBe(true);
  });

  it("keeps the preview open when touching one of its items, so that the item's link can be followed", async () => {
    canHover.value = false;
    dueSchedules.dueToday = items("Water plants");

    render(<DueSchedulesBubble />);
    fireEvent.click(screen.getByRole("link", { name: "1 due today" }));
    const item = await screen.findByText("Water plants");

    // a touch ends before its click is dispatched
    fireEvent.touchEnd(item);
    await waitForTooltipTransition();

    expect(screen.queryByText("Water plants")).not.toBeNull();
  });

  it("closes the preview when touching outside of it", async () => {
    canHover.value = false;
    dueSchedules.dueToday = items("Water plants");

    render(<DueSchedulesBubble />);
    fireEvent.click(screen.getByRole("link", { name: "1 due today" }));
    await screen.findByText("Water plants");

    fireEvent.touchEnd(document.body);

    await waitFor(() => expect(screen.queryByText("Water plants")).toBeNull());
  });

  it("renders the previewed items as links to the items and closes when one is clicked", async () => {
    dueSchedules.overdue = items("Pay bills");
    dueSchedules.journals = [
      { id: "journal-1", name: "Household", type: JournalType.Scraps },
    ];

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: "1 overdue" }));

    const itemLink = (await screen.findByText("Pay bills")).closest("a")!;
    expect(itemLink.getAttribute("href")).toBe("/journals/details/journal-1");
    expect(itemLink.textContent).toContain("Household");

    fireEvent.click(itemLink);

    await waitFor(() => expect(screen.queryByText("Pay bills")).toBeNull());
  });

  it("shows each previewed item's relative schedule date in its highlight color, without a label", async () => {
    dueSchedules.overdue = items("Pay bills");

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: "1 overdue" }));

    const date = await screen.findByText("2 days ago");
    expect(date.closest(".red")).not.toBeNull();
    expect(screen.queryByText(/Scheduled/)).toBeNull();
  });

  it("limits the preview and indicates how many items are not shown", async () => {
    dueSchedules.overdue = items(
      ...Array.from({ length: 12 }, (_, i) => `Item ${i}`),
    );

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link"));

    expect(await screen.findByText("Item 9")).toBeTruthy();
    expect(screen.queryByText("Item 10")).toBeNull();
    expect(screen.getByText("+2 more")).toBeTruthy();
  });
});
