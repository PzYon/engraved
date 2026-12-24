import { setAppBadge } from "./appBadge";

describe("setAppBadge", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function stubNavigator() {
    const badge = {
      setAppBadge: vi.fn(() => Promise.resolve()),
      clearAppBadge: vi.fn(() => Promise.resolve()),
    };
    vi.stubGlobal("navigator", badge);
    return badge;
  }

  it("should show the count", () => {
    const badge = stubNavigator();

    setAppBadge(3);

    expect(badge.setAppBadge).toHaveBeenCalledWith(3);
  });

  it("should remove the badge when there is nothing to show", () => {
    const badge = stubNavigator();

    setAppBadge(0);

    expect(badge.clearAppBadge).toHaveBeenCalledOnce();
    expect(badge.setAppBadge).not.toHaveBeenCalled();
  });

  it("should do nothing where badges are not supported", () => {
    vi.stubGlobal("navigator", {});

    expect(() => setAppBadge(3)).not.toThrow();
  });

  it("should survive the browser refusing", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    stubNavigator().setAppBadge.mockRejectedValue(new Error("refused"));

    setAppBadge(3);

    await vi.waitFor(() => expect(warn).toHaveBeenCalledOnce());
  });
});
