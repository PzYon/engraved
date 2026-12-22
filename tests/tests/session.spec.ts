import { expect } from "@playwright/test";
import { test } from "../src/fixtures";

test("restores the session from the refresh-token cookie after a reload", async ({
  page,
}) => {
  const cookies = await page.context().cookies();
  const refreshCookie = cookies.find(
    (c) => c.name === "engraved_refresh_token",
  );

  expect(refreshCookie?.httpOnly).toBe(true);
  expect(refreshCookie?.sameSite).toBe("Strict");
  expect(refreshCookie?.path).toBe("/api/auth");

  await page.reload();

  await expect(page.getByTestId("page-actions")).toBeVisible();
});

test("signing out ends the session on this device", async ({ page }) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();

  await expect(page.getByText("Track what you want.")).toBeVisible();

  await page.reload();

  await expect(page.getByText("Track what you want.")).toBeVisible();
  await expect(page.getByTestId("page-actions")).toHaveCount(0);
});
