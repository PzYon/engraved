// self-hosted fonts (bundled via the build) instead of a render-blocking
// external Google Fonts request. "Inter Variable" covers the full weight range.
import "@fontsource-variable/inter/index.css";
// Only the logo uses this font, so the basic Latin characters are enough.
import "@fontsource/pacifico/latin-400.css";
import React from "react";
import { Bootstrapper } from "./Bootstrapper";
import { createRoot } from "react-dom/client";
import { ThemeAndStylesProvider } from "./theming/ThemeAndStylesProvider";
import { ServerApi } from "./serverApi/ServerApi";
import { runWhenIdle } from "./util/runWhenIdle";
// side-effect import: registers the service worker at startup
import "./serviceWorkerUpdater";

setUpAppInsightsWhenIdle();

wakeUpApi();

createRoot(document.getElementById("root")!).render(getInitialJsx());

function wakeUpApi() {
  const start = performance.now();
  ServerApi.wakeMeUp()
    .then(() => {
      const end = performance.now();
      console.log(`API has woken up after ${Math.round(end - start)}ms`);
    })
    // Best-effort warm-up ping: if the API is unreachable, log and move on
    // rather than leaving an unhandled promise rejection at startup.
    .catch((error) => {
      console.warn("Failed to wake up API.", error);
    });
}

// Telemetry is not needed to show anything, so loading and starting it must
// not compete with getting the app on screen.
function setUpAppInsightsWhenIdle() {
  runWhenIdle(() => {
    import("./util/appInsights").then((appInsights) => {
      appInsights.setUpAppInsights();
    });
  });
}

function getInitialJsx() {
  return (
    <React.StrictMode>
      <ThemeAndStylesProvider>
        <Bootstrapper />
      </ThemeAndStylesProvider>
    </React.StrictMode>
  );
}
