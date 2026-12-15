import { useEffect, useMemo, useState } from "react";
import { useAppContext } from "../../../AppContext";
import { useSearchEntitiesQuery } from "../../../serverApi/reactQuery/queries/useSearchEntitiesQuery";
import { IEntity } from "../../../serverApi/IEntity";
import { getDueSchedules, getScheduledEntityTitle } from "./scheduleUtils";

// Items move from "due today" to "overdue" as time passes, without any data
// change, so they are re-evaluated periodically.
const reevaluateIntervalMs = 60 * 1000;

export interface IDueScheduleItem {
  id: string;
  title: string;
}

export interface IDueScheduleItems {
  overdue: IDueScheduleItem[];
  dueToday: IDueScheduleItem[];
}

export const useDueSchedules = (): IDueScheduleItems => {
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

  return useMemo(() => {
    const journals = data?.journals ?? [];
    const { overdue, dueToday } = getDueSchedules(
      data?.entities?.map((e) => e.entity) ?? [],
      user.id ?? "",
      now,
    );

    const toItem = (entity: IEntity): IDueScheduleItem => ({
      id: entity.id ?? "",
      title: getScheduledEntityTitle(entity, journals),
    });

    return { overdue: overdue.map(toItem), dueToday: dueToday.map(toItem) };
  }, [data, user.id, now]);
};
