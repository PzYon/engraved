import { ServerApi } from "../ServerApi";
import { clearQueryCache } from "../reactQuery/queryClient";
import { clearLastUser } from "./lastUser";

// Ends the session on this device: the refresh-token cookie is revoked and
// deleted, and nothing of the user is left for the next one to see.
export async function signOut(): Promise<void> {
  await ServerApi.signOut();

  clearLastUser();
  await clearQueryCache();

  // Otherwise One Tap would sign the same account right back in.
  if (typeof google !== "undefined") {
    google.accounts.id.disableAutoSelect();
  }

  window.location.assign("/");
}
