import React, { CSSProperties } from "react";
import { IAction } from "./IAction";
import { Link } from "@tanstack/react-router";
import {
  getActionLinkProps,
  isExternalAction,
  useNavigationHotkey,
} from "./useActionNavigation";

export const ActionLink: React.FC<{
  action: IAction;
  children?: React.ReactElement;
  style?: CSSProperties;
}> = ({ action, style, children }) => {
  useNavigationHotkey(action);

  if (action.isDisabled) {
    return <span style={style}>{getChildren()}</span>;
  }

  if (isExternalAction(action)) {
    return (
      <a
        href={getExternalUrl(action)}
        style={style}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
      >
        {getChildren()}
      </a>
    );
  }

  // Stop click and mouse events from bubbling: click prevents the list-row handler
  // from firing, mousedown and mouseup prevent an already-open action panel's
  // ClickAwayListener (which listens for one of them on the document) from closing.
  // Without the latter, switching from one action to another would briefly
  // navigate via root ("/") before applying the new action's params.
  const stopEvents = (e: React.SyntheticEvent) => e.stopPropagation();

  function getChildren(): React.ReactElement | React.ReactNode {
    return children ?? action.icon;
  }

  return (
    <Link
      {...getActionLinkProps(action)}
      onClick={stopEvents}
      onMouseDown={stopEvents}
      onMouseUp={stopEvents}
      style={style}
    >
      {getChildren()}
    </Link>
  );
};

// An external link gets the params of its action and none of ours: what is in
// the URL of the app means nothing to another site.
function getExternalUrl(action: IAction) {
  const url = new URL(action.href!);

  for (const [key, value] of Object.entries(action.search ?? {})) {
    if (value) {
      url.searchParams.set(key, value);
    }
  }

  return url.toString();
}
