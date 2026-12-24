/* global importScripts */
// Imported by the generated service worker (see vite.config.js). Without the
// catch, a CDN that cannot be reached (outage, ad blocker, DNS filter) would
// take everything that follows in the worker down with it: precaching, starting
// offline and applying updates. Push does not work then until a later
// deployment installs a new worker, the rest does.
try {
  importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
} catch (error) {
  console.warn("Push notifications are not available.", error);
}
