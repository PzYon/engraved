import { expect } from "@playwright/test";
import { BasePage } from "./basePage";
import { MetricJournalPage } from "./metricJournalPage";

export class AddJournalPage extends BasePage {
  async selectType(typeLabel: "Value" | "Timer" | "Scraps") {
    if (typeLabel === "Scraps") {
      return;
    }

    await this.page.getByLabel("Journal Type").click();
    await this.page.getByRole("option", { name: typeLabel }).click();
  }

  async typeName(name: string) {
    await this.page.getByLabel("Name").fill(name);
  }

  async typeDescription(description: string) {
    await this.page.getByLabel("Description").fill(description);
  }

  async clickSave() {
    await this.page.getByRole("button", { name: "Create" }).click();

    const appBar = this.page.getByTestId("app-alert-bar");
    await expect(appBar).toContainText("Added journal");

    // wait until the page is fully loaded
    await expect(this.page.getByTestId("refresh-data")).toContainClass("ready");
    await expect(this.page.getByTestId("empty-placeholder")).toBeVisible();

    return new MetricJournalPage(this.page);
  }
}
