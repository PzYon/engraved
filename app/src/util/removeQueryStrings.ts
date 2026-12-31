import type { ITelemetryItem } from "@microsoft/applicationinsights-web";

const propertiesWithUrls = ["name", "target", "data", "uri", "refUri", "url"];

// Query strings contain what the user searches for, and the signatures that give
// access to uploaded files.
export function removeQueryStrings({ baseData }: ITelemetryItem): void {
  if (!baseData) {
    return;
  }

  for (const key of propertiesWithUrls) {
    if (typeof baseData[key] === "string") {
      baseData[key] = baseData[key].replace(/\?.*$/, "");
    }
  }
}
