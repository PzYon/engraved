import { afterEach, describe, expect, it, vi } from "vitest";
import { closeOutdatedNotifications } from "./closeOutdatedNotifications";
import { ISearchResultEntity } from "../serverApi/ISearchResultEntity";

const loadedAt = new Date("2026-06-18T12:00:00.000Z").getTime();
const minute = 60 * 1000;

const getUrl = (itemId: string) =>
  `https://app.test/journals/details/j/?action-key=schedule&selected-item=${itemId}`;

function stubNotification(
  launchURL: string | undefined = getUrl("item"),
  timestamp: number | undefined = loadedAt - minute,
) {
  const notification = { data: { launchURL }, timestamp, close: vi.fn() };
  vi.stubGlobal("navigator", {
    serviceWorker: {
      getRegistration: () =>
        Promise.resolve({
          getNotifications: () => Promise.resolve([notification]),
        }),
    },
  });
  return notification;
}

const scheduled = (
  id: string,
  nextOccurrence: number,
  userId = "me",
): ISearchResultEntity => ({
  entityType: "Entry",
  entity: {
    id,
    schedules: {
      [userId]: { nextOccurrence: new Date(nextOccurrence).toISOString() },
    },
  },
});

describe("closeOutdatedNotifications", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    { name: "is not scheduled anymore", items: [] },
    {
      name: "was rescheduled",
      items: [scheduled("item", loadedAt + minute)],
    },
    {
      name: "is only scheduled for somebody else",
      items: [scheduled("item", loadedAt - minute, "other")],
    },
  ])("should close when the item $name", async ({ items }) => {
    const notification = stubNotification();

    await closeOutdatedNotifications(items, "me", loadedAt);

    expect(notification.close).toHaveBeenCalledOnce();
  });

  it("should keep what is still due", async () => {
    const notification = stubNotification();

    await closeOutdatedNotifications(
      [scheduled("item", loadedAt - 2 * minute)],
      "me",
      loadedAt,
    );

    expect(notification.close).not.toHaveBeenCalled();
  });

  it("should keep what was shown after the data was loaded", async () => {
    const notification = stubNotification(getUrl("item"), loadedAt + minute);

    await closeOutdatedNotifications([], "me", loadedAt);

    expect(notification.close).not.toHaveBeenCalled();
  });

  it.each(["https://app.test", "not a url"])(
    "should keep notifications that are not about an item (%s)",
    async (url) => {
      const notification = stubNotification(url);

      await closeOutdatedNotifications([], "me", loadedAt);

      expect(notification.close).not.toHaveBeenCalled();
    },
  );

  it("should keep unknown items when the API did not return all of them", async () => {
    const notification = stubNotification();
    const items = Array.from({ length: 100 }, (_, i) =>
      scheduled(`other-${i}`, loadedAt - minute),
    );

    await closeOutdatedNotifications(items, "me", loadedAt);

    expect(notification.close).not.toHaveBeenCalled();
  });

  it("should do nothing without a service worker", async () => {
    vi.stubGlobal("navigator", {});

    await expect(
      closeOutdatedNotifications([], "me", loadedAt),
    ).resolves.toBeUndefined();
  });

  it("should survive the browser refusing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("navigator", {
      serviceWorker: { getRegistration: () => Promise.reject(new Error()) },
    });

    await closeOutdatedNotifications([], "me", loadedAt);

    expect(warn).toHaveBeenCalledOnce();
  });
});
