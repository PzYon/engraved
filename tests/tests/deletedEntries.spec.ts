import { expect } from "@playwright/test";
import { test } from "../src/fixtures";
import { DeleteAction } from "../src/poms/deleteAction";
import { DeletedEntriesPage } from "../src/poms/deletedEntriesPage";

test("deleted scraps are listed until they are removed for good", async ({
  page,
  testData,
}) => {
  const { journals } = await testData.seed({
    journals: [
      {
        name: "My Scraps",
        type: "Scraps",
        entries: [
          { title: "First scrap", notes: "Remember the milk" },
          { title: "Second scrap" },
          { title: "Third scrap" },
        ],
      },
    ],
  });
  const { journalId, entryIds } = journals[0];

  await page.goto(
    `/journals/details/${journalId}?action-key=delete&selected-item=${entryIds[0]}`,
  );
  const deleteEntryAction = new DeleteAction(page, "Entry");
  await deleteEntryAction.clickFirstDeleteButton();
  await deleteEntryAction.typeInConfirmationTextBox("delete");
  const deleted = page.waitForResponse(
    (response) => response.request().method() === "DELETE" && response.ok(),
  );
  await deleteEntryAction.clickSecondDeleteButton();
  await deleted;

  const deletedEntriesPage = new DeletedEntriesPage(page);
  await deletedEntriesPage.openFromSettings();
  await deletedEntriesPage.expectEntries("First scrap");
  await expect(page.getByText("Remember the milk")).toBeVisible();
  await expect(page.getByText("My Scraps")).toBeVisible();

  await page.goto(
    `/journals/details/${journalId}?action-key=delete&selected-item=${journalId}`,
  );
  const deleteJournalAction = new DeleteAction(page, "Journal");
  await deleteJournalAction.clickFirstDeleteButton();
  await deleteJournalAction.typeInConfirmationTextBox("delete");
  await deleteJournalAction.clickSecondDeleteButton();

  await deletedEntriesPage.openFromSettings();
  await expect(page.getByTestId("deleted-entry")).toHaveCount(3);

  await deletedEntriesPage.deleteEntry("Second scrap");
  await expect(page.getByTestId("deleted-entry")).toHaveCount(2);
  await expect(page.getByText("Second scrap")).toBeHidden();

  await deletedEntriesPage.deleteAll();
  await deletedEntriesPage.expectEntries();

  await page.reload();
  await expect(page.getByText("Nothing here...")).toBeVisible();
});
