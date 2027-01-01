import { expect, Page } from "@playwright/test";
import { test } from "../src/fixtures";
import { clickMenuAction } from "../src/utils/clickMenuAction";
import { isAndroidTest } from "../src/utils/isAndroidTest";

// These tests verify viewport-agnostic navigation logic via the overview list
// item actions, which are collapsed behind a focus interaction on the mobile
// (android) layout. The behaviour under test is fully covered by the desktop run.
const skipReason =
  "overview list actions are collapsed on mobile; covered by the desktop run";

function overviewItem(page: Page, name: string) {
  return page
    .locator('[data-testid^="journals-list-item-"]')
    .filter({ hasText: name });
}

test.describe("action panels", () => {
  // describe-level skip so android bails out before the (auto) login fixture runs
  // eslint-disable-next-line playwright/no-skipped-test
  test.skip(({ viewport }) => isAndroidTest(viewport), skipReason);

  test("switching between actions on the same item does not close the panel in between", async ({
    page,
    testData,
  }) => {
    const { journals } = await testData.seed({
      journals: [{ name: "Switch Journal", type: "Gauge" }],
    });
    await page.goto(`/journals/details/${journals[0].journalId}`);

    const item = page.getByTestId("page-actions");

    await item.getByLabel("Edit schedule", { exact: true }).click();
    await expect(page).toHaveURL(/action-key=schedule/);

    // record every client-side navigation (history pushState/replaceState) that
    // happens while switching actions. Playwright's "framenavigated" only fires on
    // full document loads, so we hook the history API to see SPA navigations.
    await page.evaluate(() => {
      const w = window as unknown as { __urls: string[] };
      w.__urls = [];
      const record = () => w.__urls.push(location.pathname + location.search);
      for (const name of ["pushState", "replaceState"] as const) {
        const original = history[name].bind(history);
        history[name] = (...args: Parameters<History["pushState"]>) => {
          original(...args);
          record();
        };
      }
    });

    await item.getByLabel("Permissions", { exact: true }).click();
    await expect(page).toHaveURL(/action-key=permissions/);

    // the transition must actually navigate, but go straight to the new action,
    // never via the page without any action
    const urls = await page.evaluate(
      () => (window as unknown as { __urls: string[] }).__urls,
    );
    expect(urls.length).toBeGreaterThan(0);
    expect(urls.filter((url) => !url.includes("action-key="))).toEqual([]);
  });

  test("opening an add-entry panel on one journal then another keeps the second open", async ({
    page,
    testData,
  }) => {
    const { journals } = await testData.seed({
      journals: [
        { name: "Journal A", type: "Gauge" },
        { name: "Journal B", type: "Gauge" },
      ],
    });
    await page.goto("/");

    await overviewItem(page, "Journal A")
      .getByLabel("Add entry", { exact: true })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`selected-item=${journals[0].journalId}`),
    );

    await overviewItem(page, "Journal B")
      .getByLabel("Add entry", { exact: true })
      .click();

    // the second journal's panel must stay open (params not wiped), and it has to
    // be that one: the first journal's panel looks the same
    await expect(page).toHaveURL(
      new RegExp(`selected-item=${journals[1].journalId}`),
    );
    await expect(page).toHaveURL(/action-key=add-entry/);
    await expect(page.getByRole("dialog", { name: "Add entry" })).toBeVisible();
  });

  test("a floating action panel does not move the list", async ({
    page,
    testData,
  }) => {
    await testData.seed({
      journals: [
        { name: "Journal A", type: "Gauge" },
        { name: "Journal B", type: "Gauge" },
      ],
    });
    await page.goto("/");

    const items = page.locator('[data-testid^="journals-list-item-"]');
    await expect(items).toHaveCount(2);
    const lastItem = items.nth(1);
    const before = await lastItem.boundingBox();

    await clickMenuAction(items.nth(0), "Delete journal");

    const panel = page.getByRole("dialog", { name: "Delete journal" });
    await expect(panel).toBeVisible();
    // next to the three dots, and not the sheet for when there is no icon
    await expect(panel.locator(".action-panel-arrow")).toBeVisible();
    expect(await lastItem.boundingBox()).toEqual(before);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(page).not.toHaveURL(/action-key=/);
    expect(await lastItem.boundingBox()).toEqual(before);
  });

  test("opening another action closes the menu of an item", async ({
    page,
    testData,
  }) => {
    const { journals } = await testData.seed({
      journals: [
        {
          name: "Journal",
          type: "Scraps",
          entries: [{ title: "Scrap", notes: "Notes" }],
        },
      ],
    });
    await page.goto(`/journals/details/${journals[0].journalId}`);

    await page.getByRole("button", { name: "More actions" }).click();
    await expect(page.getByRole("menu")).toBeVisible();

    await page.getByLabel("Delete entry", { exact: true }).click();

    await expect(
      page.getByRole("dialog", { name: "Delete entry" }),
    ).toBeVisible();
    await expect(page.getByRole("menu")).toBeHidden();
  });

  test("editing an entry does not move the table", async ({
    page,
    testData,
  }) => {
    const { journals } = await testData.seed({
      journals: [
        {
          name: "Journal",
          type: "Gauge",
          entries: [{ value: 11 }, { value: 22 }],
        },
      ],
    });
    await page.goto(`/journals/details/${journals[0].journalId}`);

    const cell = (value: string) =>
      page.getByRole("cell", { name: value, exact: true });
    await expect(cell("11")).toBeVisible();
    await expect(cell("22")).toBeVisible();

    // the date selector for adding an entry is loaded lazily and moves the rows
    await expect(
      page.getByTestId("entries-table").getByText("now", { exact: true }),
    ).toBeVisible();

    const values = await page.getByRole("cell", { name: /^(11|22)$/ }).all();
    const lastCell = values[1];
    const before = await lastCell.boundingBox();

    await page.getByLabel("Edit entry", { exact: true }).first().click();

    const panel = page.getByRole("dialog", { name: "Edit entry" });
    await expect(panel).toBeVisible();
    expect(await lastCell.boundingBox()).toEqual(before);

    await panel.getByLabel("Value", { exact: true }).fill("33");
    await panel.getByRole("button", { name: "Update entry" }).click();

    await expect(panel).toBeHidden();
    await expect(cell("33")).toBeVisible();
  });

  test("starting a timer from the page actions does not move the page", async ({
    page,
    testData,
  }) => {
    const { journals } = await testData.seed({
      journals: [{ name: "Journal", type: "Timer" }],
    });
    await page.goto(`/journals/details/${journals[0].journalId}`);

    const content = page.getByText("No entries available.");
    await expect(content).toBeVisible();
    const before = await content.boundingBox();

    await page
      .getByTestId("page-actions")
      .getByLabel("Start timer", { exact: true })
      .click();

    const panel = page.getByRole("dialog", { name: "Timer" });
    const startButton = panel.getByRole("button", {
      name: "Start",
      exact: true,
    });
    await expect(startButton).toBeVisible();
    expect(await content.boundingBox()).toEqual(before);

    await startButton.click();
    await expect(panel).toBeHidden();
    await expect(page.getByText("Started timer")).toBeVisible();
  });

  test("adding a scrap is part of the page", async ({ page, testData }) => {
    const { journals } = await testData.seed({
      journals: [{ name: "Journal", type: "Scraps" }],
    });
    await page.goto(`/journals/details/${journals[0].journalId}`);

    await page
      .getByTestId("page-actions")
      .getByLabel("Add entry", { exact: true })
      .click();

    await expect(page.getByTestId("add-new-scrap")).toBeVisible();
    await expect(page.getByRole("dialog")).toBeHidden();
  });
});
