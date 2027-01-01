import { styled } from "@mui/material";

// Points up, in the style of the border of an action panel. Its lower end has to
// be at the inner edge of that border: the inner part then opens the border
// towards the panel, and the sides end where the border does.
export const TriangleShape = styled("span")`
  position: absolute;
  border-left: 10px solid transparent;
  border-right: 10px solid transparent;
  border-bottom: 20px solid ${(p) => p.theme.palette.primary.main};
  height: 0;
  width: 0;

  // leaves the sides about as thick as the border of the panel. Only whole pixels,
  // as the browser would round others and make the sides uneven.
  &:after {
    content: "";
    width: 0;
    height: 0;
    border-left: 5px solid transparent;
    border-right: 5px solid transparent;
    border-bottom: 10px solid ${(p) => p.theme.palette.background.paper};
    position: absolute;
    left: -5px;
    top: 10px;
    z-index: 3;
  }
`;
