import { createTheme, Palette } from "@mui/material";

export const paperBorderRadius = "10px";

export const headerHeightInPx = 64;

export const actionBorderWidth = "4px";

export const textColor = "#444444";
const primaryColor = "#2a7b9b";

// The background of the header and the frame of the action panels.
export function getAccentGradient({ text, primary }: Palette): string {
  return `linear-gradient(50deg, ${text.primary} 0%, ${primary.main} 80%)`;
}

export const engravedTheme = createTheme({
  palette: {
    primary: {
      main: primaryColor,
    },
    secondary: {
      main: primaryColor,
    },
    text: {
      primary: textColor,
    },
    background: {
      default: "#d4e3eb",
      paper: "#ffffff",
    },
  },
  typography: {
    fontFamily: '"Inter Variable", "Inter", sans-serif',
    body2: {
      color: textColor,
    },
    h1: {
      fontSize: "3rem",
      fontFamily: '"Pacifico", cursive',
    },
    h2: {
      fontSize: "1.8rem",
      color: textColor,
    },
    h5: {
      fontSize: "1.8rem",
      fontWeight: 200,
    },
  },
  components: {
    MuiPaper: {
      defaultProps: {
        elevation: 0,
        sx: { borderRadius: paperBorderRadius },
      },
    },
    MuiTooltip: {
      defaultProps: {
        enterDelay: 1000,
      },
      styleOverrides: {
        tooltip: {
          backgroundColor: primaryColor,
          color: "#ffffff",
        },
      },
    },
  },
});
