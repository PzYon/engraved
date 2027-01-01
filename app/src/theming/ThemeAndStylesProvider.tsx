import { GlobalStyles, ThemeProvider } from "@mui/material";
import React from "react";
import { engravedTheme, headerHeightInPx } from "./engravedTheme";

export const ThemeAndStylesProvider: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => (
  <ThemeProvider theme={engravedTheme}>
    <GlobalStyles
      styles={({ palette }) => ({
        "::selection": {
          backgroundColor: `${palette.primary.light} !important`,
          color: "white !important",
        },

        html: {
          background: palette.background.default,
          // keeps what is scrolled into view from ending up behind the header
          scrollPaddingTop: `${headerHeightInPx + 16}px`,
        },

        body: {
          margin: 0,
          overflowY: "scroll",
        },

        a: {
          color: `${palette.primary.main} !important`,
          textDecoration: "none",
        },

        ".ngrvd-emoji": {
          fontFamily:
            "Apple Color Emoji, Segoe UI Emoji, Segoe UI Symbol,Noto Color Emoji, sans-serif",
        },
      })}
    />
    {children}
  </ThemeProvider>
);
