import type { AnyRouter } from "@tanstack/react-router";
import { runWhenIdle } from "./runWhenIdle";

let appInsights: typeof import("./appInsights") | undefined;

// Pages visited before App Insights is ready.
const pendingRoutes: string[] = [];

// Telemetry is not needed to show anything, so loading and starting it must
// not compete with getting the app on screen.
export function setUpTelemetryWhenIdle(): void {
  runWhenIdle(async () => {
    const module = await import("./appInsights");
    module.setUpAppInsights();
    appInsights = module;

    pendingRoutes.splice(0).forEach(module.trackPageView);
  });
}

export function trackPageViews(router: AnyRouter): void {
  let lastPathname: string | undefined;

  // Before loading, so that what the new page requests is already part of it.
  router.subscribe("onBeforeLoad", ({ toLocation }) => {
    // Actions and filters only change the search params, not the page.
    if (toLocation.pathname === lastPathname) {
      return;
    }

    lastPathname = toLocation.pathname;

    const route = getRoutePattern(router, toLocation.pathname);

    if (appInsights) {
      appInsights.trackPageView(route);
    } else {
      pendingRoutes.push(route);
    }
  });
}

// E.g. "/journals/details/$journalId", as with the actual ID every journal
// would be a page of its own.
function getRoutePattern(router: AnyRouter, pathname: string): string {
  const [, params, route] = router.getMatchedRoutes(pathname);

  // "**" is what is left over of a path that only starts like a route.
  if (!route || params["**"]) {
    return "/not-found";
  }

  return route.fullPath.replace(/(.)\/$/, "$1");
}
