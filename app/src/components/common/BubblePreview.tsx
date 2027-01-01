import React, { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ClickAwayListener,
  styled,
  Tooltip,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { paperBorderRadius } from "../../theming/engravedTheme";
import {
  ActionPanelContent,
  ActionPanelFrame,
} from "./actions/ActionPanelFrame";
import { useEngravedHotkeys } from "./actions/useEngravedHotkeys";
import { TriangleShape } from "./TriangleShape";

const screenEdgeDistanceInPx = 16;
const arrowOverhangInPx = 16;

// A floating bubble that links to a page and shows a preview of that page's
// items on hover. Devices that cannot hover show it on the first tap instead
// and only navigate on the second one. The hotkey opens the preview and
// focuses its first item, so it can be used with the keyboard.
export const BubblePreview: React.FC<{
  to: string;
  ariaLabel: string;
  hotkey?: string;
  renderPreview: (close: () => void) => React.ReactNode;
  children: React.ReactNode;
}> = ({ to, ariaLabel, hotkey, renderPreview, children }) => {
  const theme = useTheme();
  const canHover = useMediaQuery("(hover: hover)");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const previewRef = useRef<HTMLDivElement>(null);
  const focusFirstItemOnOpen = useRef(false);

  useEngravedHotkeys(
    hotkey,
    (keyboardEvent) => {
      keyboardEvent.preventDefault();
      focusFirstItemOnOpen.current = true;
      setIsPreviewOpen(true);
    },
    { enabled: !!hotkey, enableOnFormTags: ["textarea", "input"] },
  );

  const close = () => setIsPreviewOpen(false);

  return (
    <ClickAwayListener
      onClickAway={(event) => {
        // The preview is rendered in a portal, i.e. outside of the bubble, so a
        // touch on one of its items counts as a click away. Closing on that
        // touchend would unmount the item before its click could navigate.
        if (previewRef.current?.contains(event.target as Node)) {
          return;
        }

        close();
      }}
    >
      <Tooltip
        open={isPreviewOpen}
        onOpen={() => setIsPreviewOpen(true)}
        onClose={close}
        disableHoverListener={!canHover}
        disableFocusListener={!canHover}
        disableTouchListener={true}
        enterDelay={200}
        placement="left"
        arrow={true}
        slots={{ arrow: PreviewArrow }}
        slotProps={{
          tooltip: {
            sx: {
              padding: 0,
              maxWidth: 360,
              backgroundColor: "transparent",
              color: theme.palette.text.primary,
              borderRadius: paperBorderRadius,
              boxShadow: theme.shadows[8],
              // The arrow ends at the bubble. Not an offset of the popper: the
              // preview would close when moving the mouse across the gap.
              '.MuiTooltip-popper[data-popper-placement*="left"] &': {
                marginRight: `${arrowOverhangInPx}px`,
              },
            },
          },
          popper: {
            // keeps the same distance to the screen edges as the bubbles
            modifiers: [
              {
                name: "preventOverflow",
                options: { padding: screenEdgeDistanceInPx },
              },
            ],
          },
          transition: {
            onEntered: () => {
              if (focusFirstItemOnOpen.current) {
                focusFirstItemOnOpen.current = false;
                previewRef.current?.querySelector<HTMLElement>("a")?.focus();
              }
            },
          },
        }}
        title={
          <ActionPanelFrame>
            <PreviewRows ref={previewRef}>{renderPreview(close)}</PreviewRows>
          </ActionPanelFrame>
        }
      >
        <Link
          to={to}
          aria-label={ariaLabel}
          onClick={(e) => {
            if (!canHover && !isPreviewOpen) {
              e.preventDefault();
              setIsPreviewOpen(true);
              return;
            }

            close();
          }}
        >
          {children}
        </Link>
      </Tooltip>
    </ClickAwayListener>
  );
};

const PreviewRows = styled(ActionPanelContent)`
  padding: 4px 6px;

  > * + * {
    border-top: 1px solid ${({ theme }) => theme.palette.background.default};
  }
`;

// The class name is left out on purpose: it brings the size and the position of
// the default arrow.
const PreviewArrow: React.FC<{ ref?: React.Ref<HTMLSpanElement> }> = ({
  ref,
}) => (
  <ArrowHost ref={ref}>
    <TriangleShape />
  </ArrowHost>
);

const ArrowHost = styled("span")`
  position: absolute;
  width: 20px;
  height: 20px;
  right: -${arrowOverhangInPx}px;

  > span {
    transform: rotate(90deg);
  }
`;
