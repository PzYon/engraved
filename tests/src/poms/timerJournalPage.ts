import { expect } from "@playwright/test";
import { JournalPage } from "./journalPage";

export class TimerJournalPage extends JournalPage {
  get tableRows() {
    return this.page
      .getByTestId("entries-table")
      .locator("tbody")
      .getByRole("row");
  }

  private get runningChip() {
    return this.tableRows.getByText("running", { exact: true });
  }

  async startEntry() {
    await this.clickPageAction("Start timer");
    await this.page.getByRole("button", { name: "Start", exact: true }).click();

    await expect(this.page.getByText("Started timer")).toBeVisible();
    await expect(this.runningChip).toBeVisible();
  }

  async stopEntry() {
    await this.clickPageAction("Stop timer");
    await this.page.getByRole("button", { name: "Stop", exact: true }).click();

    await expect(this.page.getByText("Stopped timer")).toBeVisible();
    await expect(this.runningChip).toBeHidden();
  }

  async resetEndDateToNow(index: number) {
    await this.tableRows.nth(index).getByLabel("Edit entry").click();

    // the end date is the second (last) date selector in the timer form
    await this.page.getByRole("button", { name: "now" }).last().click();
    await this.page.getByRole("button", { name: "Update entry" }).click();

    await expect(this.page.getByText("Updated entry")).toBeVisible();
  }

  async moveStartDateOfRunningEntry(index: number) {
    await this.tableRows.nth(index).getByLabel("Edit entry").click();

    const stopButton = this.page.getByRole("button", {
      name: "Stop",
      exact: true,
    });

    // without any other change, saving stops the timer even if there is no end
    // date
    await expect(stopButton).toBeVisible();
    await this.page.getByRole("button", { name: "clear" }).click();
    await expect(stopButton).toBeVisible();

    await this.page.getByRole("button", { name: "-5min" }).first().click();
    await this.page.getByRole("button", { name: "Update entry" }).click();

    await expect(this.page.getByText("Updated entry")).toBeVisible();
    await expect(this.runningChip).toBeVisible();
  }

  async validateNumberOfTableRows(expected: number) {
    await expect(this.tableRows).toHaveCount(expected);
  }

  async openAddEntryFullForm() {
    await this.clickPageAction("Start timer");
    await this.page.getByLabel("Show full form").click();
  }

  async moveStartDateFiveMinutesIntoFuture() {
    // the start date is the first date selector in the timer form
    await this.page.getByRole("button", { name: "+5min" }).first().click();
  }

  async expectDurationToMatch(pattern: RegExp) {
    await expect(this.page.getByText(pattern)).toBeVisible();
  }
}
