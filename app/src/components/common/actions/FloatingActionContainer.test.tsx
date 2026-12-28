import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DeviceWidth } from "../useDeviceWidth";
import { ActionAnchorContextProvider } from "./ActionAnchorContextProvider";
import { useSetActionAnchor } from "./ActionAnchorContext";
import { FloatingActionContainer } from "./FloatingActionContainer";

const { closeAction, device } = vi.hoisted(() => ({
  closeAction: vi.fn(),
  device: { width: 1 },
}));

vi.mock("./searchParamHooks", () => ({
  useItemAction: () => ({ closeAction }),
}));

vi.mock("../useDeviceWidth", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useDeviceWidth: () => device.width,
}));

const Icon: React.FC = () => <button ref={useSetActionAnchor()}>icon</button>;

const Item: React.FC<{ hasIcon: boolean; isOpen: boolean }> = ({
  hasIcon,
  isOpen,
}) => {
  return (
    <ActionAnchorContextProvider>
      <input aria-label="elsewhere" />
      {hasIcon ? <Icon /> : null}
      <div data-testid="item">
        {isOpen ? (
          <FloatingActionContainer label="Delete entry">
            <input aria-label="inside" />
          </FloatingActionContainer>
        ) : null}
      </div>
    </ActionAnchorContextProvider>
  );
};

function open(hasIcon = true) {
  const { rerender } = render(<Item hasIcon={hasIcon} isOpen={false} />);

  if (hasIcon) {
    screen.getByText("icon").focus();
  }

  rerender(<Item hasIcon={hasIcon} isOpen={true} />);
  // ClickAwayListener only starts listening after a tick
  act(() => vi.advanceTimersByTime(50));

  return {
    close: () => rerender(<Item hasIcon={hasIcon} isOpen={false} />),
  };
}

const isSheet = () => !!document.querySelector(".MuiDrawer-root");

describe("FloatingActionContainer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    closeAction.mockClear();
    device.width = DeviceWidth.Normal;
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("floats above the page instead of taking space in it", () => {
    open();

    expect(screen.getByRole("dialog", { name: "Delete entry" })).toBeTruthy();
    expect(screen.getByTestId("item").childElementCount).toBe(0);
    expect(isSheet()).toBe(false);
  });

  it("is a sheet on small screens", () => {
    device.width = DeviceWidth.Small;
    open();

    expect(screen.getByRole("dialog", { name: "Delete entry" })).toBeTruthy();
    expect(isSheet()).toBe(true);
  });

  it("is a sheet when the icon of the action is not on the page", () => {
    open(false);

    expect(isSheet()).toBe(true);
  });

  it("closes when pressing outside, but not inside of it", () => {
    open();

    fireEvent.mouseDown(screen.getByLabelText("inside"));
    expect(closeAction).not.toHaveBeenCalled();

    fireEvent.mouseDown(document.body);
    expect(closeAction).toHaveBeenCalledTimes(1);
  });

  it("stays open when only the release is outside, as after selecting text", () => {
    open();

    fireEvent.mouseDown(screen.getByLabelText("inside"));
    fireEvent.mouseUp(document.body);

    expect(closeAction).not.toHaveBeenCalled();
  });

  it("closes on escape", () => {
    open();

    fireEvent.keyDown(screen.getByLabelText("inside"), { key: "Escape" });

    expect(closeAction).toHaveBeenCalledTimes(1);
  });

  it("takes the focus and hands it back when closed", () => {
    const { close } = open();
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(
      true,
    );

    close();

    expect(document.activeElement).toBe(screen.getByText("icon"));
  });

  it("does not take the focus back from where it has moved to", () => {
    const { close } = open();
    screen.getByLabelText("elsewhere").focus();

    close();

    expect(document.activeElement).toBe(screen.getByLabelText("elsewhere"));
  });
});
