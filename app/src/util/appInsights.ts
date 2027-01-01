import {
  ApplicationInsights,
  DistributedTracingModes,
} from "@microsoft/applicationinsights-web";
import { envSettings } from "../env/envSettings";
import { removeQueryStrings } from "./removeQueryStrings";

let appInsights: ApplicationInsights | undefined;

export function setUpAppInsights() {
  if (appInsights || !enableAppInsights()) {
    return;
  }

  console.log("Setting up app insights");

  appInsights = new ApplicationInsights({
    config: {
      connectionString: envSettings.appInsightsConnectionString,
      // Makes requests to the API part of the trace of the app. Only the API gets
      // the header, as other domains might reject requests because of it.
      enableCorsCorrelation: true,
      correlationHeaderDomains: [new URL(envSettings.apiBaseUrl).hostname],
      // The API only knows the W3C header.
      distributedTracingMode: DistributedTracingModes.W3C,
      // "unload" is deprecated and blocked by the browsers' default permissions policy.
      // The SDK still hooks "pagehide" and "visibilitychange" to flush telemetry.
      disablePageUnloadEvents: ["unload"],
    },
  });

  appInsights.addTelemetryInitializer(removeQueryStrings);
  appInsights.loadAppInsights();
}

// Expects the pattern of the route instead of the actual URL, which contains IDs
// and search texts.
export function trackPageView(route: string) {
  if (!appInsights) {
    return;
  }

  // Everything up to the next page view belongs to this page. Without a new trace
  // for each, everything until the next reload would be a single one.
  const { telemetryTrace } = appInsights.context;
  telemetryTrace.traceID = crypto.randomUUID().replaceAll("-", "");
  telemetryTrace.name = route;

  appInsights.trackPageView({
    name: route,
    uri: window.location.origin + route,
  });
}

export function logExceptionToAppInsights(e: Error) {
  if (!enableAppInsights()) {
    console.error("Logging to App Insights: " + e.message, e);
    return;
  }

  // The regular setup waits until the browser is idle, and an error can well
  // be earlier than that.
  setUpAppInsights();

  appInsights?.trackException({
    exception: e,
    // consider adding some custom properties like "is mobile" or something like that...
    // customProperties: {},
  });
}

function enableAppInsights() {
  if (envSettings.isDev) {
    return false;
  }

  if (!envSettings.appInsightsConnectionString) {
    console.log("Missing appInsightsConnectionString from env config");
    return false;
  }

  return true;
}
