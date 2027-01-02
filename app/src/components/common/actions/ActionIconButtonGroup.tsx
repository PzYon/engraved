import React, { Suspense } from "react";
import { ActionIconButton } from "./ActionIconButton";
import { css, styled, useTheme } from "@mui/material";
import { IAction } from "./IAction";
import { ActionOrSeparator, actionSeparator } from "./actionSeparator";
import { AppSearch, useSearchSelection } from "./searchParamHooks";
import { useSetActionAnchor } from "./ActionAnchorContext";
import { Triangle } from "../Triangle";
import { StickTo } from "../StickTo";
import { Position } from "./Position";
import { ActionMenu } from "./ActionMenu";
import { splitActions } from "./splitActions";

export const ActionIconButtonGroup: React.FC<{
  actions: ActionOrSeparator[];
  // If set, all other actions are in a menu.
  visibleActionKeys?: string[];
  testId?: string;
  backgroundColor?: string;
  alignToPosition?: Position;
  stickToPosition?: Position;
}> = ({
  actions,
  visibleActionKeys,
  testId,
  backgroundColor,
  alignToPosition,
  stickToPosition,
}) => {
  const { palette } = useTheme();
  const setActionAnchor = useSetActionAnchor();

  // Which of the actions is open, and nothing else of the URL: there is a
  // group like this for every item of a list, and all of them would render
  // whenever any action is opened or closed otherwise.
  const activeActionKey = useSearchSelection(
    (search) =>
      actions
        ?.filter((action) => action !== actionSeparator)
        .find((action) => isActionActive(action, search))?.key,
  );

  if (!actions?.length) {
    return null;
  }

  const { visibleActions, menuActions } = splitActions(
    actions,
    visibleActionKeys,
  );

  const isMenuActive = menuActions.some((a) => a.key === activeActionKey);

  const finalAlignTo = alignToPosition ?? "none";
  const finalBackgroundColor = backgroundColor ?? palette.background.default;

  return (
    <StickTo
      isDisabled={stickToPosition === undefined || stickToPosition === "none"}
      position={stickToPosition ?? "none"}
      render={(isStuck) => (
        <Suspense>
          <Host>
            <RadiusSpacer
              backgroundColor={finalBackgroundColor}
              alignTo={finalAlignTo}
              position={"left"}
              isStuck={isStuck}
            />
            <ButtonContainer
              stickToPosition={stickToPosition}
              alignToPosition={finalAlignTo}
              data-testid={testId}
              sx={{ backgroundColor: finalBackgroundColor }}
              isStuck={isStuck}
            >
              {visibleActions.map((action, index) => {
                if (action === actionSeparator) {
                  return (
                    <SeparatorElement
                      key={`separator-${index}`}
                      role="separator"
                      aria-orientation="vertical"
                    />
                  );
                }

                const isActive = action.key === activeActionKey;

                return (
                  <span
                    key={action.key}
                    ref={isActive ? setActionAnchor : undefined}
                    style={{ position: "relative" }}
                  >
                    <ActionIconButton action={action} isActive={isActive} />
                    {isActive && action.hasInlinePanel ? <Triangle /> : null}
                  </span>
                );
              })}
              {menuActions.length ? (
                <span ref={isMenuActive ? setActionAnchor : undefined}>
                  <ActionMenu actions={menuActions} isActive={isMenuActive} />
                </span>
              ) : null}
            </ButtonContainer>
            <RadiusSpacer
              backgroundColor={finalBackgroundColor}
              alignTo={finalAlignTo}
              position={"right"}
              isStuck={isStuck}
            />
          </Host>
        </Suspense>
      )}
    />
  );
};

function isActionActive(action: IAction, search: AppSearch) {
  // actions that have a URL (i.e. point to a different page) are ignored
  // for the moment, because they might not even have an "action panel"
  if (action.href) {
    return false;
  }

  if (!action.search || !Object.keys(action.search).length) {
    return false;
  }

  for (const key in action.search) {
    if (action.search[key] !== (search[key] ?? null)) {
      return false;
    }
  }

  return true;
}

const RadiusSpacer: React.FC<{
  backgroundColor: string;
  alignTo: Position;
  position: "left" | "right";
  isStuck: boolean;
}> = ({ backgroundColor, alignTo, position, isStuck }) => {
  const { palette } = useTheme();

  if (alignTo === "none") {
    return null;
  }

  return (
    <div
      style={{
        visibility: isStuck ? "hidden" : "initial",
        width: "30px",
        backgroundColor: backgroundColor,
      }}
    >
      <div
        style={{
          height: "100%",
          backgroundColor: palette.background.paper,
          borderTopLeftRadius:
            position === "right" && alignTo === "bottom" ? "20px" : 0,
          borderBottomLeftRadius:
            position === "right" && alignTo === "top" ? "20px" : 0,
          borderTopRightRadius:
            position === "left" && alignTo === "bottom" ? "20px" : 0,
          borderBottomRightRadius:
            position === "left" && alignTo === "top" ? "20px" : 0,
        }}
      ></div>
    </div>
  );
};

const Host = styled("div")`
  display: flex;
`;

const ButtonContainer = styled("div")<{
  alignToPosition: Position;
  stickToPosition?: Position;
  isStuck: boolean;
}>`
  flex-shrink: 1;
  display: flex;
  // More buttons than fit next to each other would otherwise make the whole page wider than the
  // screen, which on a phone is reached quickly.
  flex-wrap: wrap;
  border-radius: 20px;
  margin-top: ${(p) =>
    p.stickToPosition && p.stickToPosition !== "none" ? "5px" : "0"};

  ${(p) => {
    if (p.isStuck) {
      return;
    }

    if (p.alignToPosition === "top") {
      return css`
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
      `;
    }

    if (p.alignToPosition === "bottom") {
      return css`
        border-top-left-radius: 0;
        border-top-right-radius: 0;
      `;
    }
  }}

  .MuiButtonBase-root:first-of-type {
    margin-left: 0;
  }
`;

const SeparatorElement = styled("div")`
  width: 1px;
  background-color: ${(p) => p.theme.palette.primary.main};
  margin: 0 ${(p) => p.theme.spacing(2)};
`;
