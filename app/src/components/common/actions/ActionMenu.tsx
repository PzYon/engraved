import React, { useState } from "react";
import MoreVert from "@mui/icons-material/MoreVert";
import {
  IconButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  MenuItemProps,
  Tooltip,
  Typography,
} from "@mui/material";
import { Link } from "@tanstack/react-router";
import { actionBorderWidth } from "../../../theming/engravedTheme";
import { IAction } from "./IAction";
import { useClickHotkey } from "./useClickHotkey";
import {
  getActionLinkProps,
  isNavigationAction,
  useNavigationHotkey,
} from "./useActionNavigation";

export const ActionMenu: React.FC<{
  actions: IAction[];
  isActive: boolean;
}> = ({ actions, isActive }) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  const close = () => setAnchor(null);

  return (
    <>
      {/* The items only exist while the menu is open, their hotkeys always work. */}
      {actions.map((action) => (
        <ActionHotkey key={action.key} action={action} />
      ))}

      {/* The tooltip would cover the panel of the action. */}
      <Tooltip title={isActive ? "" : "More actions"}>
        <IconButton
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={!!anchor}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{
            color: "primary.main",
            padding: actionBorderWidth,
            border: `${actionBorderWidth} solid`,
            borderColor: isActive ? "primary.main" : "transparent",
          }}
        >
          <MoreVert fontSize="small" />
        </IconButton>
      </Tooltip>

      <Menu
        open={!!anchor}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        // React events bubble to the list item, although the menu is not inside
        // of it in the DOM: a double click would e.g. start editing a scrap.
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          // the hotkey of an action might follow
          if (e.altKey) {
            close();
          }
        }}
      >
        {actions.map((action) => (
          <ActionMenuItem key={action.key} action={action} onClose={close} />
        ))}
      </Menu>
    </>
  );
};

const ActionHotkey: React.FC<{ action: IAction }> = ({ action }) => {
  useClickHotkey(action);
  useNavigationHotkey(action);

  return null;
};

// The remaining props are the ones the menu passes to its items.
const ActionMenuItem: React.FC<
  { action: IAction; onClose: () => void } & Omit<MenuItemProps, "action">
> = ({ action, onClose, ...menuItemProps }) => {
  const linkProps = isNavigationAction(action)
    ? { component: Link, ...getActionLinkProps(action) }
    : {};

  return (
    <MenuItem
      {...menuItemProps}
      {...linkProps}
      disabled={action.isDisabled}
      onClick={() => {
        onClose();
        action.onClick?.();
      }}
    >
      <ListItemIcon sx={{ color: "primary.main" }}>{action.icon}</ListItemIcon>
      {/* links would have a different color otherwise */}
      <ListItemText sx={{ color: "text.primary" }}>{action.label}</ListItemText>
      {action.hotkey ? (
        <Typography variant="body2" sx={{ color: "text.secondary", ml: 3 }}>
          {action.hotkey}
        </Typography>
      ) : null}
    </MenuItem>
  );
};
