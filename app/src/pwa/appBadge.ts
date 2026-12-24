// The number on the icon of the installed app, e.g. in the Windows taskbar. Not
// all browsers know it, and it is of no importance when it cannot be set.
export function setAppBadge(count: number): void {
  if (!("setAppBadge" in navigator)) {
    return;
  }

  const update = count
    ? navigator.setAppBadge(count)
    : navigator.clearAppBadge();

  update.catch((error: unknown) => {
    console.warn("Could not update the app badge.", error);
  });
}
