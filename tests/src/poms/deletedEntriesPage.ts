import { expect, Page } from "@playwright/test";
import { clickPageAction } from "../utils/clickPageAction";

export class DeletedEntriesPage {
  constructor(private page: Page) {}

  async openFromSettings() {
    await this.page.goto("/settings");
    await this.page.getByRole("button", { name: "Show deleted items" }).click();
    await expect(this.page).toHaveURL(/\/deleted$/);
  }

  async expectEntries(...texts: string[]) {
    const entries = this.page.getByTestId("deleted-entry");
    await expect(entries).toHaveCount(texts.length);

    for (const [index, text] of texts.entries()) {
      await expect(entries.nth(index)).toContainText(text);
    }
  }

  async deleteEntry(text: string) {
    await this.page
      .getByTestId("deleted-entry")
      .filter({ hasText: text })
      .getByLabel("Delete permanently")
      .click();
    await this.confirm();
  }

  async deleteAll() {
    await clickPageAction(this.page, "Delete all");
    await this.confirm();
  }

  private async confirm() {
    await this.page.getByRole("button", { name: "Yes, delete!" }).click();
  }
}
