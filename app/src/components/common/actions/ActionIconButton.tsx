import React from "react";
import { IconButton, styled, Theme, Tooltip, useTheme } from "@mui/material";
import { IAction } from "./IAction";
import { ActionLink } from "./ActionLink";
import { SxProps } from "@mui/system";
import { actionBorderWidth } from "../../../theming/engravedTheme";
import { useClickHotkey } from "./useClickHotkey";
import { isNavigationAction } from "./useActionNavigation";
import { getActionLabel } from "./actionUtils";

export const ActionIconButton: React.FC<{
  action: IAction;
  isActive?: boolean;
}> = ({ action, isActive }) => {
  const { palette } = useTheme();

  const { title, ...commonProps } = getCommonProps();

  // The tooltip would cover the panel of the action.
  const tooltip = isActive ? "" : title;

  // Actions with URLs additionally register theirs in the ActionLink component.
  useClickHotkey(action);

  if (isNavigationAction(action)) {
    return (
      <ActionLink action={action} style={{ display: "flex" }}>
        {getNoButtonIcon()}
      </ActionLink>
    );
  }

  function getNoButtonIcon() {
    return (
      <Tooltip title={tooltip}>
        <NoButtonIcon
          key={action.key}
          {...commonProps}
          sx={{
            display: "flex",
            padding: actionBorderWidth,
            borderRadius: "100%",
            ":hover": {
              backgroundColor: "action.hover",
            },
            ...getCommonSx(),
          }}
        >
          {action.icon}
        </NoButtonIcon>
      </Tooltip>
    );
  }

  function getCommonSx(): SxProps<Theme> {
    return {
      color: "primary.main",
      opacity: action.isNotActive ? 0.4 : 1,
      border: `${actionBorderWidth} solid ${isActive ? palette.primary.main : "transparent"}`,
      ...(action.sx || {}),
    };
  }

  function getCommonProps() {
    return {
      title: getActionLabel(action),
      "aria-label": action.label,
      onClick: action.onClick,
    };
  }

  return (
    <Tooltip title={tooltip}>
      <IconButton
        key={action.key}
        {...commonProps}
        sx={{ ...getCommonSx(), padding: actionBorderWidth }}
        disabled={action.isDisabled}
      >
        {action.icon}
      </IconButton>
    </Tooltip>
  );
};

const NoButtonIcon = styled("span")``;
