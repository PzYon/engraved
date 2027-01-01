import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DueSchedulesBubble } from "./DueSchedulesBubble";
import { IDueSchedulesWithJournals } from "./useDueSchedules";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { JournalType } from "../../../serverApi/JournalType";
import { subDays } from "date-fns";
import { highlightColors } from "../../../theming/highlightColors";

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

const dueSchedules = vi.hoisted((): IDueSchedulesWithJournals => ({
  items: [],
  mostCritical: undefined,
  journals: [],
  dueCount: 0,
  isLoaded: true,
  scheduled: [],
  loadedAt: 1,
}));

const setAppBadge = vi.hoisted(() => vi.fn());

vi.mock("../../../pwa/appBadge", () => ({ setAppBadge }));

const closeOutdatedNotifications = vi.hoisted(() => vi.fn());

vi.mock("../../../pwa/closeOutdatedNotifications", () => ({
  closeOutdatedNotifications,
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

const toRgb = (color: string) => {
  const element = document.createElement("div");
  element.style.color = color;
  return element.style.color;
};

// longer than the tooltip's exit transition, after which a closed preview is gone
const waitForTooltipTransition = () =>
  new Promise((resolve) => setTimeout(resolve, 500));

describe("DueSchedulesBubble", () => {
  beforeEach(() => {
    dueSchedules.items = [];
    dueSchedules.mostCritical = undefined;
    dueSchedules.journals = [];
    canHover.value = true;
    setAppBadge.mockClear();
    closeOutdatedNotifications.mockClear();
  });

  it("puts the due count on the app icon, once it is known", () => {
    dueSchedules.dueCount = 0;
    dueSchedules.isLoaded = false;
    const { rerender } = render(<DueSchedulesBubble />);
    expect(setAppBadge).not.toHaveBeenCalled();

    dueSchedules.dueCount = 2;
    dueSchedules.isLoaded = true;
    rerender(<DueSchedulesBubble />);
    expect(setAppBadge).toHaveBeenCalledExactlyOnceWith(2);
  });

  it("closes outdated notifications whenever the schedules were loaded", () => {
    dueSchedules.isLoaded = false;
    const { rerender } = render(<DueSchedulesBubble />);
    expect(closeOutdatedNotifications).not.toHaveBeenCalled();

    dueSchedules.isLoaded = true;
    rerender(<DueSchedulesBubble />);
    rerender(<DueSchedulesBubble />);
    expect(closeOutdatedNotifications).toHaveBeenCalledExactlyOnceWith(
      dueSchedules.scheduled,
      "user-1",
      1,
    );
  });

  it("renders nothing when nothing is due", () => {
    const { container } = render(<DueSchedulesBubble />);

    expect(container.innerHTML).toBe("");
  });

  it.each([
    { color: "red", name: "2 overdue" },
    { color: "yellow", name: "2 due today" },
    { color: "green", name: "2 due soon" },
  ] as const)(
    "shows a single $color pill with the most critical count, linking to the scheduled page",
    ({ color, name }) => {
      dueSchedules.items = items("a", "b", "c");
      dueSchedules.mostCritical = { color, count: 2 };

      render(<DueSchedulesBubble />);

      const link = screen.getByRole("link", { name });
      expect(link.getAttribute("href")).toBe("/scheduled");
      expect(link.textContent).toBe("2");
      expect(getComputedStyle(link.firstElementChild!).backgroundColor).toBe(
        toRgb(highlightColors[color].background),
      );
    },
  );

  it("previews all items, not only the most critical ones", async () => {
    dueSchedules.items = items("Pay bills", "Water plants");
    dueSchedules.mostCritical = { color: "red", count: 1 };

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: "1 overdue" }));

    expect(await screen.findByText("Pay bills")).toBeTruthy();
    expect(screen.getByText("Water plants")).toBeTruthy();
  });

  it("previews the titles on hover and navigates on click", async () => {
    dueSchedules.items = items("Pay bills", "Call mom");
    dueSchedules.mostCritical = { color: "red", count: 2 };

    render(<DueSchedulesBubble />);
    const link = screen.getByRole("link", { name: "2 overdue" });

    fireEvent.mouseOver(link);

    expect(await screen.findByText("Pay bills")).toBeTruthy();
    expect(screen.getByText("Call mom")).toBeTruthy();
    expect(fireEvent.click(link)).toBe(true);
  });

  it("previews the titles on the first tap and navigates on the second when hover is unavailable", async () => {
    canHover.value = false;
    dueSchedules.items = items("Water plants");
    dueSchedules.mostCritical = { color: "yellow", count: 1 };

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
    dueSchedules.items = items("Water plants");
    dueSchedules.mostCritical = { color: "yellow", count: 1 };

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
    dueSchedules.items = items("Water plants");
    dueSchedules.mostCritical = { color: "yellow", count: 1 };

    render(<DueSchedulesBubble />);
    fireEvent.click(screen.getByRole("link", { name: "1 due today" }));
    await screen.findByText("Water plants");

    fireEvent.touchEnd(document.body);

    await waitFor(() => expect(screen.queryByText("Water plants")).toBeNull());
  });

  it("renders the previewed items as links to the items and closes when one is clicked", async () => {
    dueSchedules.items = items("Pay bills");
    dueSchedules.mostCritical = { color: "red", count: 1 };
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
    dueSchedules.items = items("Pay bills");
    dueSchedules.mostCritical = { color: "red", count: 1 };

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: "1 overdue" }));

    const date = await screen.findByText("2 days ago");
    expect(date.closest(".red")).not.toBeNull();
    expect(screen.queryByText(/Scheduled/)).toBeNull();
  });

  it("limits the preview and indicates how many items are not shown", async () => {
    dueSchedules.items = items(
      ...Array.from({ length: 12 }, (_, i) => `Item ${i}`),
    );
    dueSchedules.mostCritical = { color: "red", count: 12 };

    render(<DueSchedulesBubble />);
    fireEvent.mouseOver(screen.getByRole("link"));

    expect(await screen.findByText("Item 9")).toBeTruthy();
    expect(screen.queryByText("Item 10")).toBeNull();
    expect(screen.getByText("+2 more")).toBeTruthy();
  });
});
