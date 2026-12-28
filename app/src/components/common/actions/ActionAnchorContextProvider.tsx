import React, { useState } from "react";
import {
  ActionAnchorContext,
  SetActionAnchorContext,
} from "./ActionAnchorContext";

export const ActionAnchorContextProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  return (
    <SetActionAnchorContext.Provider value={setAnchor}>
      <ActionAnchorContext.Provider value={anchor}>
        {children}
      </ActionAnchorContext.Provider>
    </SetActionAnchorContext.Provider>
  );
};
