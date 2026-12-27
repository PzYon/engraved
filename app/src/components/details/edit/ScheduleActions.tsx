import React from "react";
import { Button, styled } from "@mui/material";
import { ISchedule } from "../../../serverApi/ISchedule";
import { IEntry } from "../../../serverApi/IEntry";
import { IJournal } from "../../../serverApi/IJournal";
import { IScheduleDefinition } from "../../../serverApi/IScheduleDefinition";
import { getNextRecurrence } from "./getNextRecurrence";
import {
  getItemActionQueryParams,
  useItemAction,
} from "../../common/actions/searchParamHooks";
import { ScheduledInfo } from "../../overview/scheduled/ScheduledInfo";
import { useOverviewListContext } from "../../overview/overviewList/OverviewListContext";
import { UseMutationResult } from "@tanstack/react-query";
import { ICommandResult } from "../../../serverApi/ICommandResult";

export const ScheduleActions: React.FC<{
  hasSchedule: boolean;
  isRecurring: boolean;
  schedule?: ISchedule;
  entry?: IEntry;
  journal?: IJournal;
  modifyScheduleMutation: UseMutationResult<
    ICommandResult,
    Error,
    IScheduleDefinition,
    unknown
  >;
}> = ({
  hasSchedule,
  isRecurring,
  schedule,
  entry,
  journal,
  modifyScheduleMutation,
}) => {
  const { closeAction, openAction } = useItemAction();
  const overviewListContext = useOverviewListContext();

  if (!hasSchedule) return null;

  return (
    <MainButtons>
      <Button
        sx={{ width: "100%", flexDirection: "column" }}
        variant="contained"
        onClick={completeSchedule}
      >
        Mark {entry ? "entry" : "journal"} as done
        {isRecurring ? (
          <NextRecurrence>
            Next:&nbsp;
            <ScheduledInfo
              schedule={schedule!}
              showNextRecurrence={true}
              showRecurrenceInfo={true}
            />
          </NextRecurrence>
        ) : null}
      </Button>
      {isRecurring ? (
        <Button
          sx={{ width: "100%" }}
          variant="outlined"
          onClick={removeSchedule}
        >
          Remove schedule
        </Button>
      ) : null}
      {entry ? (
        <Button
          sx={{ width: "100%" }}
          variant="outlined"
          onClick={() => openAction("delete", entry.id)}
        >
          Delete entry
        </Button>
      ) : null}
    </MainButtons>
  );

  function removeSchedule() {
    modifyScheduleMutation.mutate({ nextOccurrence: null, onClickUrl: null });

    closeAction();
  }

  function completeSchedule() {
    const journalId = entry ? entry.parentId : journal?.id;
    const itemId = entry ? entry.id : journal?.id;

    modifyScheduleMutation.mutate({
      nextOccurrence: isRecurring
        ? (getNextRecurrence(schedule!) ?? null)
        : null,
      recurrence: schedule?.recurrence,
      onClickUrl: `${location.origin}/journals/details/${journalId}/?${new URLSearchParams(getItemActionQueryParams("schedule", itemId)).toString()}`,
    });

    closeAction();
    overviewListContext.keepFocusAtIndex();
  }
};

const MainButtons = styled("div")`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: ${(p) => p.theme.spacing(2)};
`;

const NextRecurrence = styled("span")`
  display: flex;
  font-size: smaller;
  text-transform: none;
`;
