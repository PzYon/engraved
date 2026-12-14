import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../../AppContext";
import { useSearchEntitiesQuery } from "../../../serverApi/reactQuery/queries/useSearchEntitiesQuery";
import { countDueSchedules, IDueScheduleCounts } from "./scheduleUtils";

// Items move from "due today" to "overdue" as time passes, without any data
// change, so the counts are re-evaluated periodically.
const reevaluateIntervalMs = 60 * 1000;

export const useDueScheduleCounts = (): IDueScheduleCounts => {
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
    () =>
      countDueSchedules(
        data?.entities?.map((e) => e.entity) ?? [],
        user.id ?? "",
        now,
      ),
    [data, user.id, now],
  );
};
