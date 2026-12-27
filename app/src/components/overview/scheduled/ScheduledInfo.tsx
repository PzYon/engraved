import { FormatDate } from "../../common/FormatDate";
import { DateFormat } from "../../common/dateTypes";
import ReplayOutlined from "@mui/icons-material/ReplayOutlined";
import { ISchedule } from "../../../serverApi/ISchedule";
import React from "react";
import { getNextRecurrence } from "../../details/edit/getNextRecurrence";
import { Tooltip } from "@mui/material";

export const ScheduledInfo: React.FC<{
  schedule: ISchedule;
  showNextRecurrence?: boolean;
  showRecurrenceInfo?: boolean;
}> = ({ schedule, showNextRecurrence, showRecurrenceInfo }) => {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
      }}
    >
      <FormatDate
        value={
          (showNextRecurrence
            ? getNextRecurrence(schedule)?.toString()
            : undefined) ?? schedule.nextOccurrence
        }
        dateFormat={DateFormat.relativeToNow}
        noToggle={showNextRecurrence}
      />
      {schedule.recurrence?.dateString && showRecurrenceInfo ? (
        <span style={{ marginLeft: "8px" }}>
          (&quot;{schedule.recurrence.dateString}&quot;)
        </span>
      ) : null}
      {schedule.recurrence?.dateString ? (
        <Tooltip title={schedule.recurrence.dateString}>
          <span style={{ display: "flex" }}>
            <ReplayOutlined sx={{ ml: 1, fontSize: 14 }} />
          </span>
        </Tooltip>
      ) : null}
    </span>
  );
};
