import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../../AppContext";
import { useSearchEntitiesQuery } from "../../../serverApi/reactQuery/queries/useSearchEntitiesQuery";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { IJournal } from "../../../serverApi/IJournal";
import { getDueSchedules, IDueSchedules } from "./scheduleUtils";

// Items become more critical (e.g. "due today" to "overdue") as time passes,
// without any data change, so they are re-evaluated periodically.
const reevaluateIntervalMs = 60 * 1000;

export interface IDueSchedulesWithJournals extends IDueSchedules {
  journals: IJournal[];
  isLoaded: boolean;
  // Everything that is scheduled, due or not, and when it was loaded.
  scheduled: ISearchResultEntity[];
  loadedAt: number;
}

export const useDueSchedules = (): IDueSchedulesWithJournals => {
  const { user } = useAppContext();

  // Same query as the scheduled page, so both share the cached result and its
  // invalidation on entry/schedule mutations.
  const { data, dataUpdatedAt } = useSearchEntitiesQuery({
    scheduledOnly: true,
    executeWithoutConditions: true,
  });

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = setInterval(
      () => setNow(new Date()),
      reevaluateIntervalMs,
    );
    return () => clearInterval(interval);
  }, []);

  return useMemo(
    () => ({
      ...getDueSchedules(data?.entities ?? [], user.id ?? "", now),
      journals: data?.journals ?? [],
      isLoaded: !!data,
      scheduled: data?.entities ?? [],
      loadedAt: dataUpdatedAt,
    }),
    [data, dataUpdatedAt, user.id, now],
  );
};
