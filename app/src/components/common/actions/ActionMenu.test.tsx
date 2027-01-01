import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ActionIconButtonGroup } from "./ActionIconButtonGroup";
import { IAction } from "./IAction";

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("./searchParamHooks", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useSearchSelection: (select: (search: object) => unknown) => select({}),
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  Link: ({
    to,
    search,
    resetScroll,
    ...props
  }: {
    to: string;
    search: unknown;
    resetScroll?: boolean;
  } & React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      href={to}
      data-has-search={!!search}
      data-reset-scroll={resetScroll}
      {...props}
    />
  ),
}));

const onCopy = vi.fn();
const onMove = vi.fn();

const copy: IAction = {
  key: "copy",
  label: "Copy",
  icon: null,
  onClick: onCopy,
};
const move: IAction = {
  key: "move",
  label: "Move",
  icon: null,
  hotkey: "alt+m",
  onClick: onMove,
};
const schedule: IAction = {
  key: "schedule",
  label: "Schedule",
  icon: null,
  hotkey: "alt+t",
  search: { "action-key": "schedule" },
};

function openMenu() {
  fireEvent.click(screen.getByRole("button", { name: "More actions" }));
}

describe("ActionMenu", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("hides all but the visible actions in a menu that comes last", () => {
    render(
      <ActionIconButtonGroup
        actions={[move, copy, schedule]}
        visibleActionKeys={["copy"]}
      />,
    );

    expect(
      screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Copy", "More actions"]);

    openMenu();

    expect(screen.getAllByRole("menuitem")).toHaveLength(2);
  });

  it("does not show a menu for a single action", () => {
    render(
      <ActionIconButtonGroup
        actions={[copy, move]}
        visibleActionKeys={["copy"]}
      />,
    );

    expect(screen.queryByLabelText("More actions")).toBeNull();
    expect(screen.getByLabelText("Move")).toBeTruthy();
  });

  it("does not show a menu unless asked to", () => {
    render(<ActionIconButtonGroup actions={[copy, move, schedule]} />);

    expect(screen.queryByLabelText("More actions")).toBeNull();
  });

  it("runs an action without the click reaching the surrounding item", () => {
    const onItemClick = vi.fn();
    render(
      <div onClick={onItemClick}>
        <ActionIconButtonGroup
          actions={[copy, move, schedule]}
          visibleActionKeys={["copy"]}
        />
      </div>,
    );

    openMenu();
    onItemClick.mockClear();
    fireEvent.click(screen.getByRole("menuitem", { name: /Move/ }));

    expect(onMove).toHaveBeenCalledOnce();
    expect(onItemClick).not.toHaveBeenCalled();
  });

  it("focuses the first item and closes with the button that opened it", () => {
    render(
      <ActionIconButtonGroup
        actions={[copy, move, schedule]}
        visibleActionKeys={["copy"]}
      />,
    );

    openMenu();
    expect(document.activeElement).toBe(screen.getAllByRole("menuitem")[0]);

    fireEvent.mouseDown(screen.getByRole("button", { name: "More actions" }));
    openMenu();
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("closes when pressing another action, which keeps the event to itself", () => {
    const remove: IAction = {
      key: "delete",
      label: "Delete",
      icon: null,
      search: { "action-key": "delete" },
    };
    render(
      <ActionIconButtonGroup
        actions={[remove, move, schedule]}
        visibleActionKeys={["delete"]}
      />,
    );

    openMenu();
    fireEvent.mouseDown(screen.getAllByRole("menuitem")[0]);
    expect(screen.getByRole("menu")).toBeTruthy();

    fireEvent.mouseDown(screen.getByLabelText("Delete"));
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("keeps the hotkeys working while the menu is closed", () => {
    render(
      <ActionIconButtonGroup
        actions={[copy, move, schedule]}
        visibleActionKeys={["copy"]}
      />,
    );

    fireEvent.keyDown(document.body, { key: "m", code: "KeyM", altKey: true });
    fireEvent.keyUp(document.body, { key: "m", code: "KeyM", altKey: true });
    fireEvent.keyDown(document.body, { key: "t", code: "KeyT", altKey: true });

    expect(onMove).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledOnce();
  });
});
