import { expect, test, type Locator, type Page } from "@playwright/test";

import { automationConfig } from "~/modules/config";

const maxRounds = 120;
type PlaceId =
  "street" | "products" | "operations" | "report" | "automation" | "adaptation" | "growth";

function kopecksOf(text: string): number {
  return Math.round(Number(text.replace(/[^\d,-]/gu, "").replace(",", ".")) * 100);
}

async function cash(page: Page): Promise<number> {
  return kopecksOf(await page.getByTestId("cash").innerText());
}

async function ownerTaken(page: Page): Promise<number> {
  return kopecksOf(await page.getByTestId("owner-taken").innerText());
}

function dialog(page: Page, title: string | RegExp): Locator {
  return page.getByRole("dialog", { name: title });
}

function toast(page: Page, title: string | RegExp): Locator {
  return page
    .getByRole("status")
    .locator(":scope > div")
    .filter({ has: page.locator("strong", { hasText: title }) })
    .last();
}

async function clearToasts(page: Page): Promise<void> {
  const close = page.getByRole("status").getByRole("button", { name: "Закрыть" });
  while ((await close.count()) > 0) {
    await close.first().click();
  }
}

async function openMenuFor(page: Page, target: Locator): Promise<void> {
  if ((await target.count()) === 0) {
    await page.getByRole("button", { name: "Меню", exact: true }).click();
  }
}

async function closeSheet(page: Page): Promise<void> {
  const close = page.getByRole("button", { name: "Закрыть окно" });
  if ((await close.count()) > 0) {
    await close.click();
  }
}

async function command(page: Page, name: string): Promise<void> {
  const button = page.getByRole("button", { name, exact: true });
  await openMenuFor(page, button);
  await button.click();
}

async function openPlace(page: Page, id: PlaceId): Promise<void> {
  await clearToasts(page);
  await closeSheet(page);
  if (id === "street") {
    return;
  }
  const place = page.locator(`#place-${id}`);
  await openMenuFor(page, place);
  await place.click();
  await expect(page.getByRole("button", { name: "Закрыть окно" })).toBeVisible();
}

async function stockList(page: Page): Promise<readonly number[]> {
  const list = page.getByRole("list", { name: /^Остатки/ });
  await openMenuFor(page, list);
  const texts = await list.getByRole("listitem").allInnerTexts();
  if ((await page.getByRole("dialog", { name: "Меню" }).count()) > 0) {
    await closeSheet(page);
  }
  return texts.map((text) => Number(/(\d+)\s*шт/u.exec(text)?.[1] ?? Number.NaN));
}

async function totalStock(page: Page): Promise<number> {
  return (await stockList(page)).reduce((sum, qty) => sum + qty, 0);
}

async function orderByForecast(page: Page): Promise<number> {
  await page.getByRole("button", { name: "Принять поставку" }).click();
  const order = dialog(page, /^Поставка в/);
  await order.getByRole("button", { name: "По прогнозу спроса" }).click();
  const submit = order.getByRole("button", { name: /^Заказать на/ });
  await expect(order.locator("input[type=number]").first()).not.toHaveValue("");
  const total = kopecksOf(await submit.innerText());
  if (total === 0) {
    await order.getByRole("button", { name: "Отмена" }).click();
    return 0;
  }
  await submit.click();
  await expect(toast(page, /^Поставка принята/)).toBeVisible();
  return total;
}

async function generate(page: Page, days: number): Promise<void> {
  await command(page, "Сгенерировать дни");
  const box = dialog(page, "Сгенерировать дни");
  await box.getByLabel("Сколько дней сыграть").fill(String(days));
  await box.getByRole("button", { name: "Сыграть дни" }).click();
  await expect(toast(page, new RegExp(`^Сыграно дней: ${String(days)}`, "u"))).toBeVisible();
}

async function expandWhenReady(page: Page, title: string): Promise<void> {
  for (let round = 0; round < maxRounds; round += 1) {
    await openPlace(page, "growth");
    const card = page.getByRole("region", { name: title });
    const button = card.getByRole("button", { name: title });
    if ((await button.count()) > 0 && (await button.isEnabled())) {
      await button.click();
      await expect(toast(page, /^(Новый этап открыт|Открыта точка)/u)).toBeVisible();
      return;
    }
    await openPlace(page, "street");
    await clearToasts(page);
    await orderByForecast(page);
    await generate(page, automationConfig.defaultCoverDays);
  }
  throw new Error(`Не дошли до "${title}" за ${String(maxRounds)} кругов`);
}

async function reportResult(page: Page): Promise<number> {
  const line = page
    .getByRole("region", { name: "Результат", exact: true })
    .locator("div")
    .filter({ hasText: "Результат за период" })
    .locator("dd");
  return kopecksOf(await line.innerText());
}

function decimalOf(text: string): number {
  return Number(text.replace(",", "."));
}

async function mostShiftedProduct(page: Page): Promise<string> {
  const items = page.getByRole("region", { name: "Веса спроса" }).getByRole("listitem");
  await expect(items.first()).toContainText("База");
  let best = { name: "", shift: -1 };
  for (const item of await items.all()) {
    const name = await item.locator("strong").innerText();
    const match = /База (\d+(?:,\d+)?) в день, сейчас (\d+(?:,\d+)?)/u.exec(await item.innerText());
    const base = decimalOf(match?.[1] ?? "0");
    const shift = Math.abs(decimalOf(match?.[2] ?? "0") - base) / base;
    if (shift > best.shift) {
      best = { name, shift };
    }
  }
  expect(best.shift).toBeGreaterThan(0);
  return best.name;
}

async function forecastTargets(page: Page): Promise<readonly [number, number]> {
  const text = await page.getByTestId("forecast-example").first().innerText();
  const match = /до (\d+) шт вместо (\d+) шт/u.exec(text);
  return [Number(match?.[1]), Number(match?.[2])];
}

test("C1: от поставки до сети с честным учётом", async ({ page }) => {
  await page.goto("/");

  await test.step("1. новая игра", async () => {
    await page.getByRole("button", { name: "Новая игра" }).click();
    await dialog(page, /^Начать заново/)
      .getByRole("button", { name: "Начать заново" })
      .click();
    await expect(toast(page, "Новая игра началась")).toBeVisible();
    await expect(page.getByText("Ларёк, день 1")).toBeVisible();
    await clearToasts(page);
  });

  await test.step("2. поставка: остаток вырос, деньги уменьшились ровно на сумму", async () => {
    const cashBefore = await cash(page);
    const stockBefore = await totalStock(page);
    const total = await orderByForecast(page);
    expect(total).toBeGreaterThan(0);
    await expect.poll(() => cash(page)).toBe(cashBefore - total);
    expect(await totalStock(page)).toBeGreaterThan(stockBefore);
    await clearToasts(page);
  });

  await test.step("3. обслужить покупателя: остаток меньше, деньги выросли ровно на сумму", async () => {
    const serve = page.getByRole("button", { name: /^Обслужить покупателя/ });
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const cashBefore = await cash(page);
      const stockBefore = await totalStock(page);
      await serve.click();
      const sale = toast(page, /^Продажа на/);
      const left = toast(page, "Покупатель ушёл без покупки");
      await expect(sale.or(left)).toBeVisible();
      if (await sale.isVisible()) {
        const amount = kopecksOf(await sale.locator("strong").innerText());
        await expect.poll(() => cash(page)).toBe(cashBefore + amount);
        expect(await totalStock(page)).toBeLessThan(stockBefore);
        await clearToasts(page);
        return;
      }
      await clearToasts(page);
    }
    throw new Error("Ни один покупатель не купил");
  });

  await test.step("4. продать больше, чем есть: отказ с понятным текстом", async () => {
    const cashBefore = await cash(page);
    const stockBefore = await stockList(page);
    await command(page, "Продать вручную");
    const box = dialog(page, "Продать вручную");
    await box.getByLabel("Количество").fill("999");
    await box.getByRole("button", { name: "Продать" }).click();
    await expect(toast(page, "Не получилось")).toContainText("Нельзя продать");
    expect(await cash(page)).toBe(cashBefore);
    expect(await stockList(page)).toEqual(stockBefore);
    await clearToasts(page);
  });

  await test.step("5. заказ дороже денег: отказ, ничего не изменилось", async () => {
    const cashBefore = await cash(page);
    const stockBefore = await stockList(page);
    await page.getByRole("button", { name: "Принять поставку" }).click();
    const order = dialog(page, /^Поставка в/);
    const rows = order.getByRole("listitem");
    for (const row of await rows.all()) {
      const match = /на складе (\d+) шт из (\d+)/u.exec(await row.innerText());
      const free = Number(match?.[2]) - Number(match?.[1]);
      if (free > 0) {
        await row.locator("input").fill(String(free));
      }
    }
    await expect(order.getByText(/^Денег не хватает/u)).toBeVisible();
    await order.getByRole("button", { name: /^Заказать на/ }).click();
    await expect(toast(page, "Не получилось")).toContainText("Не хватает денег");
    await expect.poll(() => cash(page)).toBe(cashBefore);
    expect(await stockList(page)).toEqual(stockBefore);
    await clearToasts(page);
  });

  await test.step('6. правило "меньше 5, заказать до 20"', async () => {
    await openPlace(page, "automation");
    const form = page.getByRole("region", { name: "Новое правило" });
    await form.getByLabel("Если остаток меньше, шт").fill("5");
    await form.getByLabel("Заказать до, шт").fill("20");
    await form.getByRole("button", { name: "Создать правило" }).click();
    await expect(toast(page, "Правило создано")).toBeVisible();
    await clearToasts(page);
  });

  await test.step("7. 30 дней: правило срабатывало", async () => {
    await openPlace(page, "street");
    await generate(page, 30);
    await openPlace(page, "automation");
    await expect(page.getByRole("region", { name: "Журнал срабатываний" })).toContainText(
      "сработало",
    );
    await clearToasts(page);
  });

  await test.step("8. сверка зелёная", async () => {
    await openPlace(page, "report");
    await page.getByRole("button", { name: "Сверить итоги с записями" }).click();
    await expect(page.getByTestId("reconciliation-verdict")).toHaveText(/^Всё сходится/u);
    await clearToasts(page);
  });

  await test.step("9. забрать деньги: забрано выросло, результат не изменился", async () => {
    const result = await reportResult(page);
    const owner = await ownerTaken(page);
    await openPlace(page, "street");
    await command(page, "Забрать деньги");
    const box = dialog(page, "Забрать деньги себе");
    await box.getByLabel("Сумма, ₽").fill("100");
    await box.getByRole("button", { name: "Забрать" }).click();
    await expect(toast(page, /^Забрано себе/u)).toBeVisible();
    await expect.poll(() => ownerTaken(page)).toBe(owner + 10_000);
    await openPlace(page, "report");
    await expect.poll(() => reportResult(page)).toBe(result);
    await expect(page.getByTestId("report-owner")).not.toHaveText("0 ₽");
    await clearToasts(page);
  });

  await test.step("10. магазин, затем сеть и новая точка", async () => {
    await openPlace(page, "street");
    await expandWhenReady(page, 'Перейти на этап "Магазин"');
    await expect(page.getByText(/^Магазин, день/u)).toBeVisible();
    await expandWhenReady(page, 'Перейти на этап "Торговая сеть"');
    await expandWhenReady(page, "Открыть новую точку сети");
    await openPlace(page, "street");
    await clearToasts(page);
    const points = page.getByRole("group", { name: "Точка" }).getByRole("button");
    await expect(points).toHaveCount(2);
    await points.first().click();
    await clearToasts(page);
  });

  await test.step('11. адаптация сдвинула веса, правило "по прогнозу" заказывает иначе, сброс вернул базу', async () => {
    await openPlace(page, "adaptation");
    const product = await mostShiftedProduct(page);
    await openPlace(page, "automation");
    const form = page.getByRole("region", { name: "Новое правило" });
    await form.getByRole("combobox").selectOption({ label: product });
    await form.getByRole("button", { name: "По прогнозу спроса" }).click();
    await form.getByRole("button", { name: "Создать правило" }).click();
    await expect(toast(page, "Правило создано")).toBeVisible();
    await openPlace(page, "adaptation");
    const [target, baseTarget] = await forecastTargets(page);
    expect(target).not.toBe(baseTarget);
    await page.getByRole("button", { name: "Сбросить адаптацию" }).click();
    await dialog(page, "Сбросить веса спроса к базе?")
      .getByRole("button", { name: "Сбросить" })
      .click();
    await expect(toast(page, "Адаптация сброшена")).toBeVisible();
    await expect
      .poll(async () => {
        const [after, base] = await forecastTargets(page);
        return after - base;
      })
      .toBe(0);
  });

  await test.step("12. перезагрузка: всё на месте", async () => {
    await openPlace(page, "street");
    const cashBefore = await page.getByTestId("cash").innerText();
    const stage = await page.getByText(/^Торговая сеть, день/u).innerText();
    await page.reload();
    await expect(page.getByTestId("cash")).toHaveText(cashBefore);
    await expect(page.getByText(stage)).toBeVisible();
  });
});
