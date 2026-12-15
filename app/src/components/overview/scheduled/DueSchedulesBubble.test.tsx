import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DueSchedulesBubble } from "./DueSchedulesBubble";
import { IDueScheduleItems } from "./useDueSchedules";

vi.mock("@tanstack/react-router", async () => {
  const { forwardRef } = await import("react");
  return {
    Link: forwardRef<HTMLAnchorElement, { to: string }>(
      ({ to, ...props }, ref) => <a ref={ref} href={to} {...props} />,
    ),
  };
});

const dueSchedules = vi.hoisted((): IDueScheduleItems => ({
  overdue: [],
  dueToday: [],
}));

vi.mock("./useDueSchedules", () => ({
  useDueSchedules: () => dueSchedules,
}));

const canHover = vi.hoisted(() => ({ value: true }));

vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => canHover.value,
}));

const items = (...titles: string[]) =>
  titles.map((title, i) => ({ id: `id-${title}-${i}`, title }));

describe("DueSchedulesBubble", () => {
  beforeEach(() => {
    dueSchedules.overdue = [];
    dueSchedules.dueToday = [];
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
