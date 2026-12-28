import React, { Suspense, useEffect, useRef } from "react";
import { ClickAwayListener, styled } from "@mui/material";
import { actionBorderWidth } from "../../../theming/engravedTheme";
import { ActionPanelContent, ActionPanelFrame } from "./ActionPanelFrame";
import { useItemAction } from "./searchParamHooks";

// For actions to stay in for longer (e.g. editing an entry): the panel is part of
// the page and pushes down what comes below it. All others use the
// FloatingActionContainer.
export const NavigationActionContainer: React.FC<{
  children: React.ReactNode;
  shrinkWidthIfPossible?: boolean;
  growWidthIfPossible?: boolean;
}> = ({ children, growWidthIfPossible, shrinkWidthIfPossible }) => {
  const domElement = useRef<HTMLDivElement>(null);

  const { closeAction } = useItemAction();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      domElement.current?.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "smooth",
      });
    }, 500);

    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Host ref={domElement}>
      <Inner
        className="action-container"
        style={{
          width: shrinkWidthIfPossible ? "auto" : "100%",
          maxWidth: growWidthIfPossible ? "100%" : "500px",
        }}
      >
        {/* Closing on touchend would remove this panel before the browser
            hit-tests the click it derives from the tap. Everything below the
            panel shifts up in between, so the click lands on another element
            than the one tapped. */}
        <ClickAwayListener
          onClickAway={closeAction}
          mouseEvent="onMouseUp"
          touchEvent={false}
        >
          {/* Contain suspension (e.g. a date selector that is loaded lazily) to
              this panel. Without a local boundary it bubbles to the route-level
              Suspense, which would blank the whole surrounding list. */}
          <ActionPanelContent>
            <Suspense fallback={null}>{children}</Suspense>
          </ActionPanelContent>
        </ClickAwayListener>
      </Inner>
    </Host>
  );
};

const Host = styled("div")`
  display: flex;
  justify-content: end;
`;

const Inner = styled(ActionPanelFrame)`
  position: relative;
  z-index: 2;
  margin-top: calc(${(p) => p.theme.spacing(2)} - ${actionBorderWidth});
`;
