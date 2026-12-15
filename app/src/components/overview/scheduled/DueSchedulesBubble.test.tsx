import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DueSchedulesBubble } from "./DueSchedulesBubble";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, ...props }: { to: string }) => <a href={to} {...props} />,
}));

const counts = vi.hoisted(() => ({ overdue: 0, dueToday: 0 }));

vi.mock("./useDueScheduleCounts", () => ({
  useDueScheduleCounts: () => counts,
}));

describe("DueSchedulesBubble", () => {
  beforeEach(() => {
    counts.overdue = 0;
    counts.dueToday = 0;
  });

  it("renders nothing when nothing is overdue or due today", () => {
    const { container } = render(<DueSchedulesBubble />);

    expect(container.innerHTML).toBe("");
  });

  it("shows both counts and links to the scheduled page", () => {
    counts.overdue = 3;
    counts.dueToday = 1;

    render(<DueSchedulesBubble />);

    const link = screen.getByRole("link", {
      name: "3 overdue, 1 due today",
    });
    expect(link.getAttribute("href")).toBe("/scheduled");
    expect(link.textContent).toBe("31");
  });

  it("only shows the counts that are non-zero", () => {
    counts.dueToday = 2;

    render(<DueSchedulesBubble />);

    expect(screen.getByRole("link").textContent).toBe("2");
  });
});
