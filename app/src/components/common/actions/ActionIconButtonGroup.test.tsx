import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActionIconButtonGroup } from "./ActionIconButtonGroup";
import { actionSeparator } from "./actionSeparator";
import { IAction } from "./IAction";

vi.mock("./searchParamHooks", () => ({
  useSearchSelection: (select: (search: object) => unknown) => select({}),
}));

vi.mock("./ActionIconButton", () => ({
  ActionIconButton: ({ action }: { action: IAction }) => (
    <button>{action.label}</button>
  ),
}));

const first: IAction = { key: "first", label: "First", icon: null };
const second: IAction = { key: "second", label: "Second", icon: null };

describe("ActionIconButtonGroup", () => {
  it("should render a separator between actions", () => {
    render(
      <ActionIconButtonGroup actions={[first, actionSeparator, second]} />,
    );

    const separator = screen.getByRole("separator");
    const follows = Node.DOCUMENT_POSITION_FOLLOWING;

    expect(
      screen.getByText("First").compareDocumentPosition(separator) & follows,
    ).toBeTruthy();
    expect(
      separator.compareDocumentPosition(screen.getByText("Second")) & follows,
    ).toBeTruthy();
  });

  it("should not render a separator unless asked to", () => {
    render(<ActionIconButtonGroup actions={[first, second]} />);

    expect(screen.queryByRole("separator")).toBeNull();
  });
});
