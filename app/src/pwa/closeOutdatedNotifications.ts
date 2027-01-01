import { ISearchResultEntity } from "../serverApi/ISearchResultEntity";
import { knownQueryParams } from "../components/common/actions/searchParamHooks";
import { getScheduleForUser } from "../components/overview/scheduled/scheduleUtils";

// The API returns at most that many scheduled entries, see SearchEntriesQueryExecutor.
const maxScheduledEntries = 100;

// "timestamp" is missing in the types of TypeScript, and in some browsers.
type DisplayedNotification = Notification & { timestamp?: number };

/**
 * Closes the reminders on this device whose item is not due anymore, e.g.
 * because it was marked as done on another device.
 *
 * @param scheduled what the API returned as scheduled
 * @param loadedAt when that was. Reminders shown since are left alone, as they
 * might be for a schedule that is not known here yet.
 */
export async function closeOutdatedNotifications(
  scheduled: ISearchResultEntity[],
  userId: string,
  loadedAt: number,
): Promise<void> {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration();
    const notifications: DisplayedNotification[] =
      (await registration?.getNotifications?.()) ?? [];

    notifications
      .filter((n) => n.timestamp !== undefined && n.timestamp < loadedAt)
      .filter((n) => {
        const itemId = getItemId(n);
        return !!itemId && !isDue(itemId, scheduled, userId, loadedAt);
      })
      .forEach((n) => n.close());
  } catch (error: unknown) {
    console.warn("Could not close outdated notifications.", error);
  }
}

// OneSignal keeps the URL a reminder leads to in the data of the notification.
function getItemId(notification: Notification): string | null {
  const url: unknown = notification.data?.launchURL;

  return typeof url === "string" && URL.canParse(url)
    ? new URL(url).searchParams.get(knownQueryParams.selectedItemId)
    : null;
}

function isDue(
  itemId: string,
  scheduled: ISearchResultEntity[],
  userId: string,
  loadedAt: number,
): boolean {
  const item = scheduled.find((s) => s.entity.id === itemId);

  if (!item) {
    const entries = scheduled.filter((s) => s.entityType === "Entry");
    return entries.length >= maxScheduledEntries;
  }

  const { nextOccurrence } = getScheduleForUser(item.entity, userId);
  return !!nextOccurrence && new Date(nextOccurrence).getTime() <= loadedAt;
}
