import { expect, test } from "@playwright/test";

test("opens the game", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("От ларька до торговой сети");
});
