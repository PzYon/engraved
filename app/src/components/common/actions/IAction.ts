import React from "react";
import { SxProps } from "@mui/system";
import { Theme } from "@mui/material";

export interface IAction {
  key: string;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
  href?: string;
  search?: Record<string, string | undefined>;
  // The panel is part of the page (NavigationActionContainer) instead of
  // floating above it (FloatingActionContainer).
  hasInlinePanel?: boolean;
  sx?: SxProps<Theme>;
  isNotActive?: boolean;
  isDisabled?: boolean;
  hotkey?: string;
}
