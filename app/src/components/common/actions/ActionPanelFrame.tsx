import { styled } from "@mui/material";
import {
  actionBorderWidth,
  getAccentGradient,
  paperBorderRadius,
} from "../../../theming/engravedTheme";

export const ActionPanelFrame = styled("div")`
  padding: ${actionBorderWidth};
  border-radius: ${paperBorderRadius};
  background: ${(p) => getAccentGradient(p.theme.palette)};
`;

export const ActionPanelContent = styled("div")`
  padding: ${(p) => p.theme.spacing(2)};
  background-color: ${(p) => p.theme.palette.background.paper};
  border-radius: ${paperBorderRadius};
`;
