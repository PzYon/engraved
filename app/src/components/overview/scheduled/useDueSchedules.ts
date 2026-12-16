import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../../AppContext";
import { useSearchEntitiesQuery } from "../../../serverApi/reactQuery/queries/useSearchEntitiesQuery";
import { IJournal } from "../../../serverApi/IJournal";
import { ISearchResultEntity } from "../../../serverApi/ISearchResultEntity";
import { getDueSchedules } from "./scheduleUtils";

// Items move from "due today" to "overdue" as time passes, without any data
// change, so they are re-evaluated periodically.
const reevaluateIntervalMs = 60 * 1000;

export interface IDueSchedules {
  overdue: ISearchResultEntity[];
  dueToday: ISearchResultEntity[];
  journals: IJournal[];
}

export const useDueSchedules = (): IDueSchedules => {
  const { user } = useAppContext();

  // Same query as the scheduled page, so both share the cached result and its
  // invalidation on entry/schedule mutations.
  const { data } = useSearchEntitiesQuery(undefined, true, undefined, true);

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
    }),
    [data, user.id, now],
  );
};
