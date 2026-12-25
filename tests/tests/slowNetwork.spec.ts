import { expect, test } from "@playwright/test";

// Signing in is not needed here: what matters is that anything shows up at all.
test("starts from the cache when the server does not answer", async ({
  page,
  context,
}) => {
  const welcomeText = page.getByText("Track what you want.");

  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => {}));

  // Only from the second start on, the service worker is in charge.
  await page.reload();
  await expect(welcomeText).toBeVisible();

  const unanswered: string[] = [];
  await context.route(
    (url) => ["/", "/chunks/envSettings.js"].includes(url.pathname),
    (route) => {
      unanswered.push(new URL(route.request().url()).pathname);
    },
  );

  await page.goto("/");
  await expect(welcomeText).toBeVisible();

  expect(unanswered).toContain("/");
  expect(unanswered).toContain("/chunks/envSettings.js");
});
