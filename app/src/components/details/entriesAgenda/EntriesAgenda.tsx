import React from "react";
import { IEntry } from "../../../serverApi/IEntry";
import { JournalTypeFactory } from "../../../journalTypes/JournalTypeFactory";
import { IJournal } from "../../../serverApi/IJournal";
import { Box, Chip, Paper, Typography } from "@mui/material";
import { FormatDate } from "../../common/FormatDate";
import { JournalType } from "../../../serverApi/JournalType";
import { EntrySubRoutes } from "../../common/entries/EntrySubRoutes";
import { ActionIconButtonGroup } from "../../common/actions/ActionIconButtonGroup";
import { ActionFactory } from "../../common/actions/ActionFactory";
import { getDurationAsHhMmSsFromSeconds } from "../../../util/getDurationAsHhMmSs";
import { Streak } from "../entriesTable/Streak";
import { OverviewList } from "../../overview/overviewList/OverviewList";
import { isRunningTimer } from "../../../util/journalUtils";
import { RunningTimerChip } from "../../common/RunningTimerChip";

export const EntriesAgenda: React.FC<{
  journal: IJournal;
  entries: IEntry[];
  showStreak?: boolean;
}> = ({ journal, entries, showStreak = true }) => {
  if (!journal) {
    return null;
  }

  const journalType = JournalTypeFactory.create(journal.type);

  function getValueLabel(entry: IEntry) {
    if (journal.type === JournalType.Timer) {
      return getDurationAsHhMmSsFromSeconds(journalType.getValue(entry));
    }

    return journalType.getValue(entry).toString();
  }

  return (
    <Paper sx={{ mt: 3, mb: 3, backgroundColor: "transparent" }}>
      {showStreak ? (
        <Streak
          key={"streak-top"}
          journal={journal}
          entries={entries}
          withBackground={true}
        />
      ) : null}

      <OverviewList
        items={entries}
        showDaysBetween={true}
        renderItem={(entity) => {
          const entry = entity as IEntry;
          return (
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", alignItems: "center" }}>
                {journal.type === JournalType.Counter ? null : (
                  <Chip
                    label={getValueLabel(entry)}
                    sx={{
                      backgroundColor: "primary.main",
                      color: "common.white",
                      fontSize: "small",
                      height: "22px",
                      mr: 2,
                    }}
                  ></Chip>
                )}

                {isRunningTimer(journal, entry) ? (
                  <Box component="span" sx={{ mr: 2 }}>
                    <RunningTimerChip />
                  </Box>
                ) : null}

                <Typography style={{ flexGrow: 1 }}>
                  <FormatDate value={entry.dateTime} />
                  {entry.notes ? (
                    <span>
                      <span style={{ padding: "0 8px" }}>&#183;</span>
                      {entry.notes}
                    </span>
                  ) : null}
                </Typography>

                <ActionIconButtonGroup
                  actions={[
                    isRunningTimer(journal, entry)
                      ? ActionFactory.stopTimer(entry)
                      : ActionFactory.editEntry(entry),
                    ActionFactory.deleteEntry(entry),
                  ]}
                />
              </div>
              <EntrySubRoutes entry={entry} />
            </div>
          );
        }}
      />

      {showStreak ? (
        <Streak
          key={"streak-bottom"}
          journal={journal}
          entries={entries}
          withBackground={true}
        />
      ) : null}
    </Paper>
  );
};
