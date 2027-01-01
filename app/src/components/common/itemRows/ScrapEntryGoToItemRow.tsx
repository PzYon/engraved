import React from "react";
import Check from "@mui/icons-material/Check";
import Notes from "@mui/icons-material/Notes";
import { IScrapEntry } from "../../../serverApi/IScrapEntry";
import { IJournal } from "../../../serverApi/IJournal";
import { GoToItemRow } from "./GoToItemRow";
import { Icon } from "../Icon";
import { IconStyle } from "../IconStyle";
import { knownQueryParams } from "../actions/searchParamHooks";

export const ScrapEntryGoToItemRow: React.FC<{
  scrapEntry: IScrapEntry;
  journal?: IJournal;
  hasFocus: boolean;
  onClick?: () => void;
  renderBelow?: () => React.ReactNode;
}> = ({ scrapEntry, journal, hasFocus, onClick, renderBelow }) => {
  return (
    <GoToItemRow
      icon={
        <Icon style={IconStyle.Small}>
          {scrapEntry.scrapType === "List" ? <Check /> : <Notes />}
        </Icon>
      }
      url={`/journals/details/${scrapEntry.parentId}?${knownQueryParams.selectedItemId}=${scrapEntry.id}`}
      hasFocus={hasFocus}
      onClick={onClick}
      renderBelow={renderBelow}
    >
      <span style={{ display: "flex", alignItems: "center", width: "100%" }}>
        <span style={{ display: "flex", flexGrow: 1 }}>
          {scrapEntry.title ||
            getNotesExcerpt(scrapEntry.notes) ||
            scrapEntry.id}
        </span>
        <span
          style={{ fontSize: "smaller", color: "initial", paddingLeft: "10px" }}
        >
          X{journal?.name}X
        </span>
      </span>
    </GoToItemRow>
  );
};

// log book entries may have no title, in which case we show the beginning of their notes instead
function getNotesExcerpt(notes: string | undefined): string | undefined {
  if (!notes) {
    return undefined;
  }

  const firstLine = notes.split("\n")[0];
  return firstLine.length > 60 ? firstLine.substring(0, 60) + "..." : firstLine;
}
