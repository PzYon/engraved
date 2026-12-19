import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RecentlyViewedBubble } from "./RecentlyViewedBubble";
import { IJournal } from "../../../serverApi/IJournal";
import { JournalType } from "../../../serverApi/JournalType";

const route = vi.hoisted(() => ({
  journalId: undefined as string | undefined,
}));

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
    useMatchRoute: () => () =>
      route.journalId ? { journalId: route.journalId } : false,
  };
});

const recentlyViewed = vi.hoisted(() => ({ journals: [] as IJournal[] }));

vi.mock("./useRecentlyViewedJournals", () => ({
  useRecentlyViewedJournals: () => recentlyViewed,
}));

vi.mock("../../overview/journals/JournalIcon", () => ({
  JournalIcon: () => null,
}));

vi.mock("../../common/actions/ActionIconButton", () => ({
  ActionIconButton: () => null,
}));

// jsdom does not support hover media queries
vi.mock("@mui/material", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@mui/material")>()),
  useMediaQuery: () => true,
}));

const journal = (id: string, name: string): IJournal => ({
  id,
  name,
  type: JournalType.Counter,
});

const bubbleName = "Recently viewed journals";

describe("RecentlyViewedBubble", () => {
  beforeEach(() => {
    recentlyViewed.journals = [];
    route.journalId = undefined;
  });

  it("renders nothing when no journals were viewed yet", () => {
    const { container } = render(<RecentlyViewedBubble />);

    expect(container.innerHTML).toBe("");
  });

  it("renders nothing when only the current journal was viewed", () => {
    recentlyViewed.journals = [journal("a", "Current")];
    route.journalId = "a";

    const { container } = render(<RecentlyViewedBubble />);

    expect(container.innerHTML).toBe("");
  });

  it("links to the go-to page", () => {
    recentlyViewed.journals = [journal("a", "First")];

    render(<RecentlyViewedBubble />);

    expect(
      screen.getByRole("link", { name: bubbleName }).getAttribute("href"),
    ).toBe("/go-to");
  });

  it("previews the most recently viewed journals first on hover, without the current one", async () => {
    recentlyViewed.journals = [
      journal("c", "Current"),
      journal("b", "Newer"),
      journal("a", "Older"),
    ];
    route.journalId = "c";

    render(<RecentlyViewedBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: bubbleName }));

    const newer = (await screen.findByText("Newer")).closest("a")!;
    expect(newer.getAttribute("href")).toBe("/journals/details/b");
    expect(
      newer.compareDocumentPosition(screen.getByText("Older")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText("Current")).toBeNull();
  });

  it("limits the preview to 20 journals", async () => {
    recentlyViewed.journals = Array.from({ length: 25 }, (_, i) =>
      journal(`${i}`, `Journal ${i}`),
    );

    render(<RecentlyViewedBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: bubbleName }));

    expect(await screen.findByText("Journal 19")).toBeTruthy();
    expect(screen.queryByText("Journal 20")).toBeNull();
  });

  it("opens the preview and focuses the most recent journal on the hotkey", async () => {
    recentlyViewed.journals = [journal("b", "Newer"), journal("a", "Older")];

    render(<RecentlyViewedBubble />);
    fireEvent.keyDown(document.body, { key: "b", code: "KeyB", altKey: true });

    const newer = (await screen.findByText("Newer")).closest("a")!;
    await waitFor(() => expect(document.activeElement).toBe(newer));
  });

  it("closes the preview when a journal is clicked", async () => {
    recentlyViewed.journals = [journal("a", "First")];

    render(<RecentlyViewedBubble />);
    fireEvent.mouseOver(screen.getByRole("link", { name: bubbleName }));
    fireEvent.click((await screen.findByText("First")).closest("a")!);

    await waitFor(() => expect(screen.queryByText("First")).toBeNull());
  });
});
