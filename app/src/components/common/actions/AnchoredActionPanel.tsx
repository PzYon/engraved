import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ClickAwayListener, Popper, PopperProps, styled } from "@mui/material";
import { TriangleShape } from "../TriangleShape";
import { ActionPanelContent, ActionPanelFrame } from "./ActionPanelFrame";

const screenEdgeDistanceInPx = 16;

const baseModifiers: NonNullable<PopperProps["modifiers"]> = [
  { name: "offset", options: { offset: [0, 12] } },
  // By default a transform is used, which unlike the icon is not aligned to whole
  // pixels, so that the arrow would be slightly off.
  { name: "computeStyles", options: { gpuAcceleration: false } },
  {
    name: "flip",
    // left: for a high panel there might be no room above or below the icon
    options: {
      padding: screenEdgeDistanceInPx,
      fallbackPlacements: ["top-end", "left"],
    },
  },
  {
    name: "preventOverflow",
    // altAxis: a panel that fits nowhere next to the icon covers the
    // icon instead of being cut off
    options: { padding: screenEdgeDistanceInPx, altAxis: true },
  },
  {
    // the arrow would point at something else then
    name: "hideArrowIfAnchorIsCovered",
    enabled: true,
    phase: "main",
    requires: ["preventOverflow"],
    fn: ({ state }) => {
      const { reference, popper } = state.rects;
      const { x, y } = state.modifiersData.popperOffsets!;

      state.attributes.popper = {
        ...state.attributes.popper,
        "data-covers-anchor":
          x < reference.x + reference.width &&
          x + popper.width > reference.x &&
          y < reference.y + reference.height &&
          y + popper.height > reference.y,
      };
    },
  },
];

type PopperInstance = { update: () => Promise<unknown> };

export const AnchoredActionPanel: React.FC<{
  anchor: HTMLElement;
  label: string;
  // The content is a menu, which brings its own role, size and spacing.
  isMenu?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ anchor, label, isMenu, onClose, children }) => {
  const popperRef = useRef<PopperInstance | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const [arrow, setArrow] = useState<HTMLElement | null>(null);

  const modifiers = useMemo(
    () => [
      ...baseModifiers,
      // the padding keeps the arrow off the rounded corners
      { name: "arrow", options: { element: arrow, padding: 8 } },
    ],
    [arrow],
  );

  useFocusWhileOpen(panel);
  useCloseMenuOnPressOutside(isMenu ? panel : null, anchor, onClose);

  useEffect(() => {
    // e.g. when opened by a link, the item can be anywhere on the page
    anchor.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "smooth",
    });
  }, [anchor]);

  // Popper follows scrolling and resizing of the window, but neither the page
  // moving below the panel nor the panel growing, as when data has been loaded.
  // No observer reports an element being moved, hence looking at every frame.
  useEffect(() => {
    if (!panel) {
      return;
    }

    let lastLayout = "";
    let frame = requestAnimationFrame(function check() {
      const { top, left } = anchor.getBoundingClientRect();
      const layout = [top, left, panel.offsetWidth, panel.offsetHeight].join();

      if (layout !== lastLayout) {
        lastLayout = layout;
        popperRef.current?.update();
      }

      frame = requestAnimationFrame(check);
    });

    return () => cancelAnimationFrame(frame);
  }, [anchor, panel]);

  return (
    <FloatingPopper
      open={true}
      anchorEl={anchor}
      popperRef={popperRef as PopperProps["popperRef"]}
      placement="bottom-end"
      modifiers={modifiers}
      role={isMenu ? undefined : "dialog"}
      aria-label={isMenu ? undefined : label}
      onKeyDown={(e) => {
        // Events of e.g. an open date picker arrive here too, although it is
        // not inside the panel. Escape closes only the picker then.
        const isFromPanel = e.currentTarget.contains(e.target as Node);

        if (e.key === "Escape" && isFromPanel && !e.defaultPrevented) {
          onClose();
        }
      }}
    >
      {/* Closes when pressing outside, and not when releasing there: that also
          happens after selecting text in the panel, or when a date picker moves
          while being clicked. Not on touchend, as that comes with scrolling. */}
      <ClickAwayListener
        onClickAway={onClose}
        mouseEvent={isMenu ? false : "onMouseDown"}
        touchEvent={false}
      >
        <div>
          <Panel
            ref={setPanel}
            tabIndex={-1}
            sx={isMenu ? { width: "max-content" } : undefined}
          >
            <ActionPanelContent sx={isMenu ? { padding: 0 } : undefined}>
              {children}
            </ActionPanelContent>
          </Panel>
          {/* outside of the panel, which would cut it off as it scrolls */}
          <Arrow ref={setArrow} className="action-panel-arrow">
            <TriangleShape />
          </Arrow>
        </div>
      </ClickAwayListener>
    </FloatingPopper>
  );
};

// Links of actions keep the press to themselves, so that one panel can replace
// another (see ActionLink). A menu has to close then nevertheless, hence it
// listens while the event is still on its way down. Its anchor is left out, as
// the click on it would open the menu again.
function useCloseMenuOnPressOutside(
  menu: HTMLElement | null,
  anchor: HTMLElement,
  onClose: () => void,
) {
  useEffect(() => {
    if (!menu) {
      return;
    }

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;

      if (!menu.contains(target) && !anchor.contains(target)) {
        onClose();
      }
    };

    document.addEventListener("mousedown", onMouseDown, true);
    return () => document.removeEventListener("mousedown", onMouseDown, true);
  }, [menu, anchor, onClose]);
}

// The panel is at the end of the document, where tabbing would not get to from
// the icon. Hence it takes the focus, and hands it back when it is closed.
function useFocusWhileOpen(panel: HTMLElement | null) {
  useLayoutEffect(() => {
    if (!panel) {
      return;
    }

    const previouslyFocused = document.activeElement as HTMLElement | null;

    if (!panel.contains(previouslyFocused)) {
      // the arrow keys only work from within a menu
      const menuItem = panel.querySelector<HTMLElement>(
        '[role="menuitem"]:not([aria-disabled="true"])',
      );

      (menuItem ?? panel).focus({ preventScroll: true });
    }

    return () => {
      // The focus might have moved on already, by clicking somewhere else.
      if (panel.contains(document.activeElement)) {
        previouslyFocused?.focus({ preventScroll: true });
      }
    };
  }, [panel]);
}

const Arrow = styled("div")`
  position: absolute;
  width: 20px;
  height: 20px;
`;

// above the page including what sticks to it, but below dialogs and popups,
// which are opened from within the panel
const FloatingPopper = styled(Popper)`
  z-index: ${(p) => p.theme.zIndex.drawer};

  // reaches from the icon over the border of the panel
  &[data-popper-placement^="bottom"] .action-panel-arrow {
    top: -16px;
  }

  &[data-popper-placement^="top"] .action-panel-arrow {
    bottom: -16px;

    > span {
      transform: rotate(180deg);
    }
  }

  &[data-covers-anchor] .action-panel-arrow {
    visibility: hidden;
  }

  &[data-popper-placement^="left"] .action-panel-arrow {
    right: -16px;

    > span {
      transform: rotate(90deg);
    }
  }
`;

const Panel = styled(ActionPanelFrame)`
  box-sizing: border-box;
  width: min(500px, calc(100vw - ${2 * screenEdgeDistanceInPx}px));
  max-height: calc(100dvh - ${2 * screenEdgeDistanceInPx}px);
  overflow-y: auto;
  outline: none;
  box-shadow: ${(p) => p.theme.shadows[8]};
`;
