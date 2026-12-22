import type { buildInfo } from "../../env/buildInfo";

// When the buster changes, PersistQueryClientProvider discards the stored cache
// before restoring it. It is made of:
// - the shape of the API's data, so a deploy only drops the cache when what is
//   in there may no longer be what the app expects. Builds without a hash fall
//   back to the version, i.e. to dropping it on every deploy.
// - the user, so nobody ever sees another user's data restored from IndexedDB.
export function getPersistedCacheBuster(
  build: Pick<typeof buildInfo, "apiSchemaHash" | "version">,
  userId: string | undefined,
): string {
  return `${build.apiSchemaHash || build.version || "dev"}:${userId ?? "anon"}`;
}
