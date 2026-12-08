import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

import type { GameDto, SuggestionDto } from "~/modules/api";
import { automationConfig } from "~/modules/config";

const maxRounds = 80;
const shots = "docs/screenshots";

const tabs = [
  { id: "products", file: "products" },
  { id: "operations", file: "operations" },
  { id: "report", file: "report" },
  { id: "automation", file: "automation" },
  { id: "adaptation", file: "adaptation" },
  { id: "growth", file: "growth" },
] as const;

async function stockUp(request: APIRequestContext, shopId: number): Promise<void> {
  const suggestion = (await (
    await request.get(`/api/purchases?shopId=${String(shopId)}`)
  ).json()) as SuggestionDto;
  const items = suggestion.items.filter((item) => item.qty > 0);
  if (items.length > 0) {
    await request.post("/api/purchases", { data: { shopId, items } });
  }
}

async function playUntilShop(request: APIRequestContext): Promise<void> {
  for (let round = 0; round < maxRounds; round += 1) {
    const game = (await (await request.get("/api/game")).json()) as GameDto;
    if (game.options.some((option) => option.kind === "stage" && option.ready)) {
      await request.post("/api/expansion", { data: { kind: "stage" } });
      return;
    }
    await stockUp(request, 1);
    await request.post("/api/days/generate", {
      data: { days: automationConfig.defaultCoverDays },
    });
  }
  throw new Error("Магазин не открылся");
}

async function shoot(page: Page, name: string, project: string): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await page.screenshot({
    path: `${shots}/${project}-${name}.png`,
    fullPage: project === "wide",
    animations: "disabled",
  });
}

test("скриншоты улицы и всех мест", async ({ page, request }, info) => {
  const project = info.project.name.replace("screenshots-", "");
  const problems: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      problems.push(`console: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    problems.push(`page: ${error.message}`);
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      problems.push(`${String(response.status())} ${response.url()}`);
    }
  });
  await request.delete("/api/game");
  await playUntilShop(request);
  await request.post("/api/rules", {
    data: {
      shopId: 1,
      productId: "water",
      threshold: 10,
      targetMode: "forecast",
      target: 30,
      coverDays: 4,
      enabled: true,
    },
  });
  for (let round = 0; round < 4; round += 1) {
    await stockUp(request, 1);
    await request.post("/api/days/generate", {
      data: { days: automationConfig.defaultCoverDays },
    });
  }
  await request.post("/api/reconciliation");

  await page.goto("/");
  await expect(page.getByText(/^Магазин, день/u)).toBeVisible();
  await page.getByRole("button", { name: "Принять поставку" }).click();
  const order = page.getByRole("dialog", { name: /^Поставка в/u });
  await order.getByRole("button", { name: "По прогнозу спроса" }).click();
  await expect(order.locator("input[type=number]").first()).not.toHaveValue("");
  await shoot(page, "purchase", project);
  await order.getByRole("button", { name: /^Заказать на/u }).click();
  await page.waitForTimeout(700);
  await shoot(page, "game", project);

  const dismiss = page.getByRole("status").getByRole("button", { name: "Закрыть" });
  while ((await dismiss.count()) > 0) {
    await dismiss.first().click();
  }
  const menu = page.getByRole("button", { name: "Меню", exact: true });
  if ((await menu.count()) > 0) {
    await menu.click();
    await shoot(page, "menu", project);
    await page.getByRole("button", { name: "Закрыть окно" }).click();
  }

  for (const tab of tabs) {
    const close = page.getByRole("status").getByRole("button", { name: "Закрыть" });
    while ((await close.count()) > 0) {
      await close.first().click();
    }
    const leave = page.getByRole("button", { name: "Закрыть окно" });
    if ((await leave.count()) > 0) {
      await leave.click();
    }
    const place = page.locator(`#place-${tab.id}`);
    if ((await place.count()) === 0) {
      await page.getByRole("button", { name: "Меню", exact: true }).click();
    }
    await place.click();
    await page.waitForLoadState("networkidle");
    if (tab.id === "report") {
      await page.getByRole("button", { name: "Сверить итоги с записями" }).click();
      await expect(page.getByTestId("reconciliation-verdict")).toBeVisible();
      await page.getByRole("status").getByRole("button", { name: "Закрыть" }).first().click();
    }
    await shoot(page, tab.file, project);
  }
  expect(problems).toEqual([]);
});
