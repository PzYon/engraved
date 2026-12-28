import { createContext, useContext } from "react";

// Connects the icon of the open action with the panel that floats next to it.
// They are rendered in different places (e.g. the row of a table and what comes
// below it), but as the open action is part of the URL, there is only one.
export const ActionAnchorContext = createContext<HTMLElement | null>(null);

// Separate from the anchor itself: there is a group of icons for every item of
// a list, and none of them should render when the anchor changes.
export const SetActionAnchorContext = createContext<
  (anchor: HTMLElement | null) => void
>(() => {});

export const useActionAnchor = () => useContext(ActionAnchorContext);

export const useSetActionAnchor = () => useContext(SetActionAnchorContext);
