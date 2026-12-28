import { styled } from "@mui/material";

// Points up, in the style of the border of an action panel.
export const TriangleShape = styled("span")`
  position: absolute;
  border-left: 10px solid transparent;
  border-right: 10px solid transparent;
  border-bottom: 22px solid ${(p) => p.theme.palette.primary.main};
  height: 0;
  width: 0;

  &:after {
    content: "";
    width: 0;
    height: 0;
    border-left: 10px solid transparent;
    border-right: 10px solid transparent;
    border-bottom: 22px solid ${(p) => p.theme.palette.common.white};
    position: absolute;
    left: -10px;
    top: 10px;
    z-index: 3;
  }
`;
