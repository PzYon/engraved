import React from "react";
import { Link } from "@tanstack/react-router";
import { styled, Typography } from "@mui/material";
import { useDueScheduleCounts } from "./useDueScheduleCounts";
import { highlightColors } from "../../../theming/highlightColors";

export const DueSchedulesBubble: React.FC = () => {
  const { overdue, dueToday } = useDueScheduleCounts();

  if (!overdue && !dueToday) {
    return null;
  }

  return (
    <Host
      to="/scheduled"
      aria-label={`${overdue} overdue, ${dueToday} due today`}
      title={`${overdue} overdue, ${dueToday} due today`}
    >
      {overdue ? (
        <Count className="overdue">
          <Typography component="span">{overdue}</Typography>
        </Count>
      ) : null}
      {dueToday ? (
        <Count className="due-today">
          <Typography component="span">{dueToday}</Typography>
        </Count>
      ) : null}
    </Host>
  );
};

const Host = styled(Link)`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  text-decoration: none;
`;

const Count = styled("span")`
  min-width: 28px;
  padding: 2px 8px;
  border-radius: 45px;
  border: 2px solid ${({ theme }) => theme.palette.common.white};
  box-shadow: ${({ theme }) => theme.shadows[3]};
  text-align: center;

  &.overdue {
    background-color: ${highlightColors.red.background};
    color: ${highlightColors.red.text};
  }

  &.due-today {
    background-color: ${highlightColors.yellow.background};
    color: ${highlightColors.yellow.text};
  }
`;
