import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from "@tanstack/react-router";

const appInsights = vi.hoisted(() => ({
  setUpAppInsights: vi.fn(),
  trackPageView: vi.fn(),
}));

vi.mock("./appInsights", () => appInsights);

function createTestRouter(url: string) {
  const root = createRootRoute();
  const details = createRoute({
    getParentRoute: () => root,
    path: "/journals/details/$journalId",
  });

  return createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "/" }),
      createRoute({ getParentRoute: () => root, path: "/entries" }),
      details.addChildren([
        createRoute({ getParentRoute: () => details, path: "/" }),
        createRoute({ getParentRoute: () => details, path: "/edit" }),
      ]),
    ]),
    history: createMemoryHistory({ initialEntries: [url] }),
  });
}

describe("telemetry", () => {
  let telemetry: typeof import("./telemetry");
  let becomeIdle: () => void;

  beforeEach(async () => {
    vi.clearAllMocks();
    vi.resetModules();
    vi.stubGlobal("requestIdleCallback", (callback: () => void) => {
      becomeIdle = callback;
    });
    telemetry = await import("./telemetry");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function open(url: string) {
    const router = createTestRouter(url);
    telemetry.trackPageViews(router);
    telemetry.setUpTelemetryWhenIdle();
    await router.load();

    return async (nextUrl: string) => {
      router.history.push(nextUrl);
      await router.load();
    };
  }

  async function startAppInsights() {
    becomeIdle();
    await vi.waitFor(() =>
      expect(appInsights.setUpAppInsights).toHaveBeenCalled(),
    );
  }

  function getTrackedRoutes() {
    return appInsights.trackPageView.mock.calls.map(([route]) => route);
  }

  it("tracks the pattern of the route instead of the URL", async () => {
    const goTo = await open("/journals/details/abc?q=private");
    await startAppInsights();
    await goTo("/journals/details/abc/edit");
    await goTo("/");
    await goTo("/entries");

    expect(getTrackedRoutes()).toEqual([
      "/journals/details/$journalId",
      "/journals/details/$journalId/edit",
      "/",
      "/entries",
    ]);
  });

  it("tracks every journal, but not changes of the search params", async () => {
    const goTo = await open("/journals/details/a");
    await startAppInsights();
    await goTo("/journals/details/a?q=private");
    await goTo("/journals/details/b");

    expect(getTrackedRoutes()).toEqual([
      "/journals/details/$journalId",
      "/journals/details/$journalId",
    ]);
  });

  it("keeps the pages visited before App Insights is ready", async () => {
    const goTo = await open("/");
    await goTo("/entries");

    expect(getTrackedRoutes()).toEqual([]);

    await startAppInsights();

    expect(getTrackedRoutes()).toEqual(["/", "/entries"]);
  });

  it("does not track unknown URLs as they are", async () => {
    const goTo = await open("/unknown/private");
    await startAppInsights();
    await goTo("/entries/private");

    expect(getTrackedRoutes()).toEqual(["/not-found", "/not-found"]);
  });
});
