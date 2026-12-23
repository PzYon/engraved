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
import { useEngravedHotkeys } from "./actions/useEngravedHotkeys";

const screenEdgeDistanceInPx = 16;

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
        slotProps={{
          tooltip: {
            sx: {
              padding: 0,
              maxWidth: 360,
              backgroundColor: theme.palette.background.paper,
              color: theme.palette.text.primary,
              borderRadius: paperBorderRadius,
              boxShadow: theme.shadows[8],
            },
          },
          arrow: { sx: { color: theme.palette.background.paper } },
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
          <PreviewRows ref={previewRef}>{renderPreview(close)}</PreviewRows>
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

const PreviewRows = styled("div")`
  padding: 4px 6px;

  > * + * {
    border-top: 1px solid ${({ theme }) => theme.palette.background.default};
  }
`;
