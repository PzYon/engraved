import { Locator } from "@playwright/test";

// For the actions of an item that are behind its three dots.
export async function clickMenuAction(item: Locator, name: string) {
  await item.getByRole("button", { name: "More actions" }).click();
  await item.page().getByRole("menuitem", { name }).click();
}
