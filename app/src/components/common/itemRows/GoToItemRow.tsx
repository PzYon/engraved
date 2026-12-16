import React from "react";
import { styled, Typography } from "@mui/material";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEngravedHotkeys } from "../actions/useEngravedHotkeys";
import { iconSizesInPx, IconStyle } from "../IconStyle";

export const GoToItemRow: React.FC<{
  children: React.ReactNode;
  icon: React.ReactNode;
  url: string;
  hasFocus: boolean;
  renderAtEnd?: () => React.ReactNode;
  renderBelow?: () => React.ReactNode;
  onClick?: () => void;
}> = ({ children, icon, url, hasFocus, renderAtEnd, renderBelow, onClick }) => {
  const navigate = useNavigate();
  const { to, search } = getLinkTarget(url);

  useEngravedHotkeys("enter", () => navigate({ to, search }), {
    enabled: hasFocus,
  });

  return (
    <Typography
      component="div"
      style={{ display: "flex", alignItems: "center", padding: "4px 8px" }}
    >
      <span style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
        <Link
          to={to}
          search={search}
          onClick={onClick}
          style={{ display: "flex", alignItems: "center" }}
        >
          <IconContainer>{icon}</IconContainer>
          {children}
        </Link>
        {/* outside the link, so that interacting with it does not navigate */}
        {renderBelow ? <Below>{renderBelow()}</Below> : null}
      </span>
      {renderAtEnd ? <span>{renderAtEnd()}</span> : null}
    </Typography>
  );
};

const iconSpacingInPx = 8;

const IconContainer = styled("div")`
  padding-right: ${iconSpacingInPx}px;
  padding-top: 4px;
`;

// aligns with the text next to the icon
const Below = styled("span")`
  display: flex;
  padding-left: ${iconSizesInPx[IconStyle.Small] + iconSpacingInPx}px;
`;

function getLinkTarget(url: string): {
  to: string;
  search?: Record<string, string>;
} {
  const [to, rawSearch] = url.split("?", 2);
  const search = rawSearch
    ? Object.fromEntries(new URLSearchParams(rawSearch).entries())
    : undefined;

  return {
    to,
    search: search && Object.keys(search).length ? search : undefined,
  };
}
