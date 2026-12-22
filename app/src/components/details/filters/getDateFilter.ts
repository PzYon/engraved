import { IJournal } from "../../../serverApi/IJournal";
import { getUiSettings } from "../../../util/journalUtils";
import { DateFilterConfig } from "../edit/DateFilterConfig";
import { journalDefaultUiSettings } from "../journalDefaultUiSettings";

export function getDateFilter(journal: IJournal): DateFilterConfig {
  return (
    getUiSettings(journal).dateFilter ?? journalDefaultUiSettings.dateFilter!
  );
}
