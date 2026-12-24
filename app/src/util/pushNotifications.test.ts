import OneSignal from "react-onesignal";

vi.mock("react-onesignal", () => ({
  default: {
    init: vi.fn(() => Promise.resolve()),
    login: vi.fn(() => Promise.resolve()),
    User: {
      PushSubscription: {
        optedIn: true,
        token: "token" as string | undefined,
        optIn: vi.fn(() => Promise.resolve()),
        optOut: vi.fn(() => Promise.resolve()),
      },
    },
  },
}));

function stubPermission(
  permission: NotificationPermission,
  answer: NotificationPermission = permission,
) {
  vi.stubGlobal("Notification", {
    permission,
    requestPermission: () => Promise.resolve(answer),
  });
}

describe("pushNotifications", () => {
  let push: typeof import("./pushNotifications");

  beforeEach(async () => {
    vi.clearAllMocks();
    // what has been set up is remembered per page load
    vi.resetModules();
    push = await import("./pushNotifications");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("should resume with the user when permission is granted", async () => {
    stubPermission("granted");

    await push.resumePushNotifications("user-id");

    expect(OneSignal.init).toHaveBeenCalledOnce();
    expect(OneSignal.login).toHaveBeenCalledWith("user-id");
    expect(OneSignal.User.PushSubscription.optIn).not.toHaveBeenCalled();
  });

  it("should not load anything when permission is not granted", async () => {
    stubPermission("default");

    await push.resumePushNotifications("user-id");

    expect(await push.arePushNotificationsEnabled("user-id")).toBe(false);
    expect(OneSignal.init).not.toHaveBeenCalled();
  });

  it("should not reject on resume when OneSignal is unreachable", async () => {
    stubPermission("granted");
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.mocked(OneSignal.init).mockRejectedValueOnce(new Error("blocked"));

    await expect(
      push.resumePushNotifications("user-id"),
    ).resolves.toBeUndefined();
  });

  it("should initialize only once", async () => {
    stubPermission("granted");

    await push.resumePushNotifications("user-id");
    expect(await push.arePushNotificationsEnabled("user-id")).toBe(true);
    await push.enablePushNotifications("user-id");

    expect(OneSignal.init).toHaveBeenCalledOnce();
    expect(OneSignal.User.PushSubscription.optIn).toHaveBeenCalledOnce();
  });

  it("should not opt in when permission is denied", async () => {
    stubPermission("default", "denied");

    await expect(push.enablePushNotifications("user-id")).rejects.toThrow(
      "not allowed",
    );
    expect(OneSignal.init).not.toHaveBeenCalled();
  });

  it("should opt out", async () => {
    stubPermission("granted");

    await push.enablePushNotifications("user-id");
    await push.disablePushNotifications();

    expect(OneSignal.User.PushSubscription.optOut).toHaveBeenCalledOnce();
  });
});
