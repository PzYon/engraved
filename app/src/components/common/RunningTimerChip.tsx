import { Chip } from "@mui/material";
import React from "react";

export const RunningTimerChip: React.FC = () => (
  <Chip
    label="running"
    sx={{
      backgroundColor: "primary.main",
      color: "common.white",
      fontSize: "small",
      height: "22px",
    }}
  />
);
