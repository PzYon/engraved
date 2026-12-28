import { styled } from "@mui/material";
import {
  actionBorderWidth,
  paperBorderRadius,
} from "../../../theming/engravedTheme";

export const ActionPanelFrame = styled("div")`
  padding: ${actionBorderWidth};
  border-radius: ${paperBorderRadius};
  background: linear-gradient(
    50deg,
    ${(p) => p.theme.palette.text.primary} 0%,
    ${(p) => p.theme.palette.primary.main} 80%
  );
`;

export const ActionPanelContent = styled("div")`
  padding: ${(p) => p.theme.spacing(2)};
  background-color: ${(p) => p.theme.palette.common.white};
  border-radius: ${paperBorderRadius};
`;
