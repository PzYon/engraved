import { clickMenuAction } from "../src/utils/clickMenuAction";
import { expect, Page } from "@playwright/test";
import { test } from "../src/fixtures";
import { TestData } from "../src/api/testData";
import {
  navigateToEntriesPage,
  navigateToHome,
  navigateToJournalPage,
  navigateToScheduledPage,
} from "../src/utils/navigateTo";
import { isAndroidTest } from "../src/utils/isAndroidTest";
import { DeleteAction } from "../src/poms/deleteAction";
import { ScheduledPage } from "../src/poms/scheduledPage";
import { ScrapsJournalPage } from "../src/poms/scrapsJournalPage";
import { ScrapMarkdownComponent } from "../src/poms/scrapMarkdownComponent";

async function seedScrapsJournal(
  page: Page,
  testData: TestData,
): Promise<ScrapsJournalPage> {
  const { journals } = await testData.seed({
    journals: [{ name: "My Journal", type: "Scraps" }],
  });
  await page.goto(`/journals/details/${journals[0].journalId}`);
  return new ScrapsJournalPage(page);
}

test("add schedule to entry and mark as done", async ({ page, testData }) => {
  const journalPage = await seedScrapsJournal(page, testData);

  const quickNotificationDialog = await journalPage.clickAddQuickScrapAction();

  await quickNotificationDialog.selectJournal("My Journal");
  await quickNotificationDialog.typeTitle("Do Stuff tom at 17:30");
  const entityId = await quickNotificationDialog.clickSave();

  await navigateToHome(page);
  let scheduledPage = await navigateToScheduledPage(page);

  const entity = scheduledPage.getEntityElement(entityId);
  await expect(entity).toBeVisible();

  /* eslint-disable playwright/no-conditional-in-test */
  if (isAndroidTest()) {
    await entity.click();
  }

  await clickMenuAction(entity, "Edit schedule");

  await page.getByRole("button", { name: "Mark entry as done" }).click();

  await navigateToHome(page);
  scheduledPage = await navigateToScheduledPage(page);

  await scheduledPage.expectNotToShowEntity(entityId);

  const entriesPage = await navigateToEntriesPage(page);
  await entriesPage.expectToShowEntity(entityId);
});

test("delete entry from schedule action", async ({ page, testData }) => {
  const journalPage = await seedScrapsJournal(page, testData);

  const quickNotificationDialog = await journalPage.clickAddQuickScrapAction();

  await quickNotificationDialog.selectJournal("My Journal");
  await quickNotificationDialog.typeTitle("Do Stuff tom at 17:30");
  const entityId = await quickNotificationDialog.clickSave();

  await page.goto(`/scheduled?action-key=schedule&selected-item=${entityId}`);

  await page.getByRole("button", { name: "Delete entry" }).click();
  await expect(page).toHaveURL(/action-key=delete/);

  const deleteAction = new DeleteAction(page, "Entry");
  await deleteAction.clickFirstDeleteButton();
  await deleteAction.typeInConfirmationTextBox("delete");
  await deleteAction.clickSecondDeleteButton();

  await new ScheduledPage(page).expectNotToShowEntity(entityId);
});

test("auto-save keeps an existing schedule", async ({ page, testData }) => {
  const journalPage = await seedScrapsJournal(page, testData);

  // create a scheduled note (the date in the title sets the schedule)
  const quickAdd = await journalPage.clickAddQuickScrapAction();
  await quickAdd.selectJournal("My Journal");
  await quickAdd.typeTitle("Buy milk tom at 17:30");
  await quickAdd.typeContent("remember");
  const entityId = await quickAdd.clickSave();

  // it shows up on the scheduled page
  await navigateToHome(page);
  let scheduledPage = await navigateToScheduledPage(page);
  await expect(scheduledPage.getEntityElement(entityId)).toBeVisible();

  // edit the note's body and trigger auto-save by clicking outside the scrap
  await navigateToHome(page);
  await navigateToJournalPage(page, "My Journal");

  const note = new ScrapMarkdownComponent(page);
  await note.dblClickToEdit();
  await note.typeAtEnd(" and bread");
  await note.blurToAutoSave(true);

  // the schedule must survive the auto-save: still on the scheduled page
  await navigateToHome(page);
  scheduledPage = await navigateToScheduledPage(page);
  await expect(scheduledPage.getEntityElement(entityId)).toBeVisible();
});

test("editing the title keeps an existing schedule", async ({
  page,
  testData,
}) => {
  const journalPage = await seedScrapsJournal(page, testData);

  const quickAdd = await journalPage.clickAddQuickScrapAction();
  await quickAdd.selectJournal("My Journal");
  await quickAdd.typeTitle("Buy milk tom at 17:30");
  await quickAdd.typeContent("remember");
  const entityId = await quickAdd.clickSave();

  await navigateToHome(page);
  let scheduledPage = await navigateToScheduledPage(page);
  await expect(scheduledPage.getEntityElement(entityId)).toBeVisible();

  // change the title to a value without a date, then auto-save by clicking out.
  await navigateToHome(page);
  await navigateToJournalPage(page, "My Journal");

  const note = new ScrapMarkdownComponent(page);
  await note.dblClickToEdit();
  await page.getByTestId("placeholder-Title").click();
  await page.getByTestId("placeholder-Title").fill("Buy groceries");
  await note.blurToAutoSave(true);

  // a save never removes a schedule: it is still on the scheduled page.
  await navigateToHome(page);
  scheduledPage = await navigateToScheduledPage(page);
  await expect(scheduledPage.getEntityElement(entityId)).toBeVisible();
});
