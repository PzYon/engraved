import React, { Suspense, useEffect, useState } from "react";
import { Drawer, styled } from "@mui/material";
import { DeviceWidth, useDeviceWidth } from "../useDeviceWidth";
import { paperBorderRadius } from "../../../theming/engravedTheme";
import { useActionAnchor } from "./ActionAnchorContext";
import { AnchoredActionPanel } from "./AnchoredActionPanel";
import { useItemAction } from "./searchParamHooks";

// For actions that are a short interruption (e.g. confirming a deletion): the
// panel floats above the page, so that opening and closing it does not move
// anything. Actions to stay in for longer use the NavigationActionContainer.
export const FloatingActionContainer: React.FC<{
  label: string;
  children: React.ReactNode;
}> = ({ label, children }) => {
  const anchor = useActionAnchor();
  const isSmall = useDeviceWidth() === DeviceWidth.Small;
  const { closeAction } = useItemAction();

  // The icon only makes itself known once it is mounted, which can be together
  // with this panel. Without waiting for that, the sheet would flash up.
  const [isMounted, setIsMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setIsMounted(true), []);

  if (!isMounted) {
    return null;
  }

  // Contain suspension (e.g. a date selector that is loaded lazily) to this
  // panel, as it would blank the whole surrounding list otherwise.
  const content = <Suspense fallback={null}>{children}</Suspense>;

  // An action can be open without its icon being on the page (e.g. by URL).
  if (isSmall || !anchor) {
    return (
      <Drawer
        open={true}
        anchor="bottom"
        onClose={closeAction}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-modal": true,
            "aria-label": label,
            sx: {
              maxHeight: "90dvh",
              borderRadius: `${paperBorderRadius} ${paperBorderRadius} 0 0`,
            },
          },
        }}
      >
        <SheetContent>{content}</SheetContent>
      </Drawer>
    );
  }

  return (
    <AnchoredActionPanel anchor={anchor} label={label} onClose={closeAction}>
      {content}
    </AnchoredActionPanel>
  );
};

const SheetContent = styled("div")`
  box-sizing: border-box;
  width: 100%;
  max-width: 500px;
  margin: 0 auto;
  padding: ${(p) => p.theme.spacing(3)} ${(p) => p.theme.spacing(2)};
  padding-bottom: calc(
    ${(p) => p.theme.spacing(3)} + env(safe-area-inset-bottom)
  );
`;
