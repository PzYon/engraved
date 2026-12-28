import { expect, Page } from "@playwright/test";

export class PermissionsAction {
  constructor(private page: Page) {}

  async addUserWithWritePermissions(email: string) {
    await this.typeEmail(email);
    await this.selectWritePermissions();

    await this.page.getByLabel("Add", { exact: true }).click();
  }

  async savePermissions() {
    await this.page.getByRole("button", { name: "Save" }).click();

    await expect(
      this.page.getByText("Modified journal permissions"),
    ).toBeVisible();

    await expect(
      this.page.getByRole("dialog", { name: "Permissions" }),
    ).toBeHidden();
  }

  private async typeEmail(value: string) {
    await this.page.getByLabel("Mail Address").click();
    await this.page.getByLabel("Mail Address").fill(value);
  }

  private async selectWritePermissions() {
    await this.page.getByRole("combobox", { name: "Permission" }).click();
    await this.page.getByRole("option", { name: "Write" }).click();
  }
}
