import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { gameConfig } from "~/modules/config";
import { DomainError } from "~/modules/errors";
import { closeGame } from "~/modules/game";
import { logger } from "~/modules/logger";
import { rubles } from "~/modules/money";

import {
  adaptationRoute,
  dailyReportsRoute,
  eventsRoute,
  expansionRoute,
  gameRoute,
  generateRoute,
  httpStatus,
  loadGame,
  nextDayRoute,
  operationRoute,
  operationsRoute,
  productsRoute,
  purchasesRoute,
  reconciliationRoute,
  reportsRoute,
  respond,
  rulesRoute,
  salesRoute,
  withdrawalsRoute,
  type AdaptationDto,
  type DaySummaryDto,
  type ErrorDto,
  type ExpansionResultDto,
  type FeedEntryDto,
  type GameDto,
  type GenerationDto,
  type OperationDto,
  type PageDto,
  type ProductDto,
  type PurchaseResultDto,
  type ReconciliationDto,
  type ReportDto,
  type RuleDto,
  type SaleResultDto,
  type SuggestionDto,
} from ".";

const base = "http://game.test/api";

function get(path: string): Request {
  return new Request(`${base}${path}`);
}

function send(method: string, path: string, body?: unknown): Request {
  return new Request(`${base}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? null : typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function read<T>(response: Promise<Response>, status: number = httpStatus.ok): Promise<T> {
  const resolved = await response;
  const body: unknown = await resolved.json();
  expect(resolved.status, JSON.stringify(body)).toBe(status);
  return body as T;
}

async function fails(
  response: Promise<Response>,
  status: number,
  code: string,
  message?: string,
): Promise<ErrorDto> {
  const error = await read<ErrorDto>(response, status);
  expect(error.code).toBe(code);
  if (message !== undefined) {
    expect(error.message).toBe(message);
  }
  return error;
}

function context(id: string) {
  return { params: Promise.resolve({ id }) };
}

async function stockUp(): Promise<PurchaseResultDto> {
  const suggestion = await read<SuggestionDto>(purchasesRoute.GET(get("/purchases?shopId=1")));
  return read<PurchaseResultDto>(
    purchasesRoute.POST(send("POST", "/purchases", { shopId: 1, items: suggestion.items })),
    httpStatus.created,
  );
}

describe("api", () => {
  let folder: string;

  beforeEach(() => {
    logger.setSink(() => undefined);
    folder = mkdtempSync(join(tmpdir(), "kiosk-api-"));
    process.env[gameConfig.databasePathVariable] = join(folder, "game.sqlite");
  });

  afterEach(() => {
    closeGame();
    Reflect.deleteProperty(process.env, gameConfig.databasePathVariable);
    rmSync(folder, { recursive: true, force: true });
    logger.resetSink();
  });

  it("returns the game state and starts a new game", async () => {
    const state = await read<GameDto>(gameRoute.GET());
    expect(loadGame()).toEqual(state);
    expect(state).toMatchObject({ day: 1, startingCash: gameConfig.startingCash });
    expect(state.stage.id).toBe("kiosk");
    expect(state.shops[0]?.stock[0]).toMatchObject({ productId: "water", unitCost: rubles(25) });
    expect(state.options[0]?.conditions).toHaveLength(3);
    await read<DaySummaryDto>(nextDayRoute.POST());
    const fresh = await read<GameDto>(gameRoute.DELETE(send("DELETE", "/game?seed=42")));
    expect(fresh).toMatchObject({ day: 1, seed: 42 });
    expect((await read<GameDto>(gameRoute.DELETE(send("DELETE", "/game")))).seed).toBe(
      gameConfig.defaultSeed,
    );
    await fails(gameRoute.DELETE(send("DELETE", "/game?seed=abc")), 400, "invalid_input");
  });

  it("buys, rejects unaffordable orders and validates input", async () => {
    const bought = await stockUp();
    expect(bought.partial).toBe(false);
    expect(bought.operation).toMatchObject({ type: "purchase", typeLabel: "Поставка" });
    expect(bought.operation.cashAfter).toBeLessThan(bought.operation.cashBefore);
    expect(bought.operation.lines[0]?.name).toBe("Вода 0,5 л");
    await fails(
      purchasesRoute.POST(
        send("POST", "/purchases", { shopId: 1, items: [{ productId: "chips", qty: 9_000 }] }),
      ),
      409,
      "capacity",
    );
    await fails(
      purchasesRoute.POST(send("POST", "/purchases", "not json")),
      400,
      "invalid_input",
      "Тело запроса должно быть JSON-объектом",
    );
    await fails(purchasesRoute.POST(send("POST", "/purchases", [1])), 400, "invalid_input");
    await fails(
      purchasesRoute.POST(send("POST", "/purchases", { shopId: 1, items: [] })),
      400,
      "invalid_input",
      'Поле "Строки заказа" должно быть списком от 1 до 20 элементов',
    );
    await fails(
      purchasesRoute.POST(send("POST", "/purchases", { shopId: 1, items: "water" })),
      400,
      "invalid_input",
    );
    await fails(
      purchasesRoute.POST(send("POST", "/purchases", { shopId: 1, items: [5] })),
      400,
      "invalid_input",
      'Элемент списка "Строки заказа" должен быть объектом',
    );
    await fails(
      purchasesRoute.POST(
        send("POST", "/purchases", { shopId: 1, items: [{ productId: "caviar", qty: 1 }] }),
      ),
      400,
      "invalid_input",
    );
    await fails(
      purchasesRoute.POST(
        send("POST", "/purchases", { shopId: 1.5, items: [{ productId: "water", qty: 1 }] }),
      ),
      400,
      "invalid_input",
      `Поле "Точка" должно быть целым числом от 1 до ${String(Number.MAX_SAFE_INTEGER)}`,
    );
    await fails(
      purchasesRoute.POST(
        send("POST", "/purchases", { shopId: "1", items: [{ productId: "water", qty: 1 }] }),
      ),
      400,
      "invalid_input",
    );
    await fails(
      purchasesRoute.POST(
        send("POST", "/purchases", { shopId: 7, items: [{ productId: "water", qty: 1 }] }),
      ),
      404,
      "shop_not_found",
    );
  });

  it("sells to customers and by hand, refusing goods that are not there", async () => {
    const empty = await read<SaleResultDto>(
      salesRoute.POST(send("POST", "/sales", { shopId: 1 })),
      httpStatus.created,
    );
    expect(empty.operation).toBeNull();
    expect(empty.sold).toBe(0);
    await fails(
      salesRoute.POST(send("POST", "/sales", { shopId: 1, productId: "gum", qty: 1 })),
      409,
      "out_of_stock",
    );
    await stockUp();
    await read<RuleDto>(
      rulesRoute.POST(
        send("POST", "/rules", {
          shopId: 1,
          productId: "water",
          threshold: 39,
          target: 40,
          targetMode: "forecast",
          coverDays: 1,
        }),
      ),
      httpStatus.created,
    );
    const sold = await read<SaleResultDto>(
      salesRoute.POST(send("POST", "/sales", { shopId: 1, productId: "water", qty: 2 })),
      httpStatus.created,
    );
    expect(sold).toMatchObject({ productId: "water", wanted: 2, sold: 2, lost: 0 });
    expect(sold.rules[0]).toMatchObject({ status: "skipped", reason: "stock_ok", operation: null });
    const rules = await read<RuleDto[]>(rulesRoute.GET(get("/rules")));
    await read<RuleDto>(
      rulesRoute.PATCH(send("PATCH", "/rules", { id: rules[0]?.id, targetMode: "fixed" })),
    );
    const refilled = await read<SaleResultDto>(
      salesRoute.POST(send("POST", "/sales", { shopId: 1, productId: "water", qty: 1 })),
      httpStatus.created,
    );
    expect(refilled.rules[0]).toMatchObject({ status: "fired", reason: null });
    expect(refilled.rules[0]?.operation?.source).toBe("automation");
    const served = await read<SaleResultDto>(
      salesRoute.POST(send("POST", "/sales", { shopId: 1 })),
      httpStatus.created,
    );
    expect(served.operation?.type).toBe("sale");
  });

  it("moves days, generates, reports and reconciles", async () => {
    await stockUp();
    const generated = await read<GenerationDto>(
      generateRoute.POST(send("POST", "/days/generate", { days: 5 })),
    );
    expect(generated).toMatchObject({ days: 5, fromDay: 1, toDay: 5 });
    await fails(
      generateRoute.POST(send("POST", "/days/generate", { days: 91 })),
      400,
      "invalid_input",
    );
    const report = await read<ReportDto>(reportsRoute.GET(get("/reports")));
    expect(report).toMatchObject({ scope: 0, from: 1, to: 6, cashFlowMatches: true });
    const shopReport = await read<ReportDto>(reportsRoute.GET(get("/reports?scope=1&from=2&to=3")));
    expect(shopReport).toMatchObject({ scope: 1, from: 2, to: 3 });
    await fails(reportsRoute.GET(get("/reports?from=5&to=2")), 400, "invalid_period");
    const daily = await read<ReportDto[]>(dailyReportsRoute.GET(get("/reports/daily")));
    expect(daily.map((item) => item.from)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(daily.reduce((sum, item) => sum + item.result, 0)).toBe(report.result);
    const window = await read<ReportDto[]>(
      dailyReportsRoute.GET(get("/reports/daily?scope=1&from=3&to=4")),
    );
    expect(window.map((item) => item.from)).toEqual([3, 4]);
    const clamped = await read<ReportDto[]>(
      dailyReportsRoute.GET(get("/reports/daily?from=1&to=70")),
    );
    expect(clamped).toHaveLength(60);
    expect(clamped[0]?.from).toBe(11);
    await fails(dailyReportsRoute.GET(get("/reports/daily?from=5&to=2")), 400, "invalid_input");
    const reconciliation = await read<ReconciliationDto>(reconciliationRoute.POST());
    expect(reconciliation.ok).toBe(true);
    expect(reconciliation.mismatches).toEqual([]);
    expect(reconciliation.rows.length).toBeGreaterThan(0);
  });

  it("keeps the owner's money separate and grows the business", async () => {
    const taken = await read<OperationDto>(
      withdrawalsRoute.POST(send("POST", "/withdrawals", { amount: rubles(500) })),
      httpStatus.created,
    );
    expect(taken).toMatchObject({ type: "withdrawal", sourceLabel: "Игрок" });
    await fails(
      withdrawalsRoute.POST(send("POST", "/withdrawals", { amount: rubles(1_000_000) })),
      409,
      "not_enough_cash",
    );
    await fails(
      expansionRoute.POST(send("POST", "/expansion", { kind: "stage" })),
      409,
      "expansion_not_ready",
    );
    await fails(
      expansionRoute.POST(send("POST", "/expansion", { kind: "shop" })),
      409,
      "no_expansion",
    );
    await fails(
      expansionRoute.POST(send("POST", "/expansion", { kind: "castle" })),
      400,
      "invalid_input",
      'Поле "Вид расширения" должно быть одним из: stage, shop',
    );
    for (let round = 0; round < 40; round += 1) {
      const state = await read<GameDto>(gameRoute.GET());
      if (state.options.some((option) => option.ready)) {
        break;
      }
      await stockUp();
      await read<GenerationDto>(generateRoute.POST(send("POST", "/days/generate", { days: 3 })));
    }
    const grown = await read<ExpansionResultDto>(
      expansionRoute.POST(send("POST", "/expansion", { kind: "stage" })),
      httpStatus.created,
    );
    expect(grown).toMatchObject({ stage: "shop", shopId: 1, shopName: "Магазин" });
    expect(grown.operation.type).toBe("expansion");
  });

  it("lists, searches and reprices products", async () => {
    await stockUp();
    const page = await read<PageDto<ProductDto>>(productsRoute.GET(get("/products?limit=2")));
    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).not.toBeNull();
    const next = await read<PageDto<ProductDto>>(
      productsRoute.GET(get(`/products?limit=2&cursor=${String(page.nextCursor)}`)),
    );
    expect(next.items[0]?.productId).not.toBe(page.items[0]?.productId);
    const found = await read<PageDto<ProductDto>>(
      productsRoute.GET(get("/products?shopId=1&search=%D0%B2%D0%BE%D0%B4&filter=all")),
    );
    expect(found.items.map((item) => item.productId)).toEqual(["water"]);
    const low = await read<PageDto<ProductDto>>(productsRoute.GET(get("/products?filter=out")));
    expect(low.items).toEqual([]);
    await fails(productsRoute.GET(get("/products?filter=rare")), 400, "invalid_input");
    await fails(productsRoute.GET(get(`/products?search=${"я".repeat(61)}`)), 400, "invalid_input");
    await fails(productsRoute.GET(get("/products?cursor=broken")), 400, "bad_cursor");
    const repriced = await read<ProductDto>(
      productsRoute.PATCH(
        send("PATCH", "/products", { shopId: 1, productId: "water", price: rubles(50) }),
      ),
    );
    expect(repriced.price).toBe(rubles(50));
    await fails(
      productsRoute.PATCH(send("PATCH", "/products", { shopId: 1, productId: "water", price: 1 })),
      400,
      "invalid_input",
    );
  });

  it("filters the journal and shows one operation with before and after", async () => {
    await stockUp();
    await read<GenerationDto>(generateRoute.POST(send("POST", "/days/generate", { days: 2 })));
    const sales = await read<PageDto<OperationDto>>(
      operationsRoute.GET(
        get("/operations?type=sale&source=simulation&shopId=1&dayFrom=1&dayTo=2"),
      ),
    );
    expect(sales.items.length).toBeGreaterThan(0);
    expect(sales.items.every((operation) => operation.type === "sale")).toBe(true);
    const mixed = await read<PageDto<OperationDto>>(
      operationsRoute.GET(get("/operations?type=rent,salary&type=purchase&search=вода")),
    );
    expect(mixed.items.map((operation) => operation.type)).toEqual(["purchase"]);
    await fails(operationsRoute.GET(get("/operations?type=gift")), 400, "invalid_input");
    await fails(operationsRoute.GET(get("/operations?dayFrom=-1")), 400, "invalid_input");
    await fails(operationsRoute.GET(get("/operations?limit=500")), 400, "invalid_input");
    const first = sales.items[0];
    const one = await read<OperationDto>(
      operationRoute.GET(get("/operations/1"), context(String(first.id))),
    );
    expect(one).toEqual(first);
    await fails(operationRoute.GET(get("/operations/x"), context("x")), 400, "invalid_input");
    await fails(
      operationRoute.GET(get("/operations/999999"), context("999999")),
      404,
      "operation_not_found",
    );
  });

  it("manages rules and shows them firing in the feed", async () => {
    await stockUp();
    const rule = await read<RuleDto>(
      rulesRoute.POST(
        send("POST", "/rules", {
          shopId: 1,
          productId: "water",
          threshold: 5,
          targetMode: "forecast",
          target: 20,
          coverDays: 3,
          enabled: true,
        }),
      ),
      httpStatus.created,
    );
    expect(rule).toMatchObject({ productName: "Вода 0,5 л", targetMode: "forecast" });
    await fails(
      rulesRoute.POST(send("POST", "/rules", { shopId: 1, productId: "gum" })),
      409,
      "rule_limit",
    );
    await fails(
      rulesRoute.POST(send("POST", "/rules", { shopId: 1, productId: "gum", enabled: "yes" })),
      400,
      "invalid_input",
      'Поле "Включено" должно быть true или false',
    );
    await fails(
      rulesRoute.PATCH(send("PATCH", "/rules", { id: rule.id, threshold: 0 })),
      400,
      "invalid_input",
    );
    const updated = await read<RuleDto>(
      rulesRoute.PATCH(send("PATCH", "/rules", { id: rule.id, targetMode: "fixed", target: 25 })),
    );
    expect(updated).toMatchObject({ targetMode: "fixed", target: 25, threshold: 5 });
    await read<GenerationDto>(generateRoute.POST(send("POST", "/days/generate", { days: 8 })));
    expect(await read<RuleDto[]>(rulesRoute.GET(get("/rules?shopId=1")))).toHaveLength(1);
    expect(await read<RuleDto[]>(rulesRoute.GET(get("/rules")))).toHaveLength(1);
    const fired = await read<PageDto<FeedEntryDto>>(
      eventsRoute.GET(get("/events?type=rule_fired")),
    );
    expect(fired.items[0]).toMatchObject({ tone: "rule", ruleId: rule.id });
    const all = await read<PageDto<FeedEntryDto>>(eventsRoute.GET(get("/events?limit=3")));
    expect(all.items).toHaveLength(3);
    await fails(eventsRoute.GET(get("/events?type=party")), 400, "invalid_input");
    expect(
      await read<{ id: number }>(rulesRoute.DELETE(send("DELETE", `/rules?id=${String(rule.id)}`))),
    ).toEqual({ id: rule.id });
    await fails(rulesRoute.DELETE(send("DELETE", "/rules")), 400, "invalid_input");
    await fails(rulesRoute.DELETE(send("DELETE", "/rules?id=77")), 404, "rule_not_found");
  });

  it("shows adaptation and resets it", async () => {
    await stockUp();
    await read<RuleDto>(
      rulesRoute.POST(
        send("POST", "/rules", { shopId: 1, productId: "gum", targetMode: "forecast" }),
      ),
      httpStatus.created,
    );
    await read<GenerationDto>(generateRoute.POST(send("POST", "/days/generate", { days: 4 })));
    const adapted = await read<AdaptationDto>(adaptationRoute.GET(get("/adaptation")));
    expect(adapted).toMatchObject({ shopId: 1, alpha: 0.25, lastResetDay: null });
    expect(adapted.demand[0]?.recent[0]).toMatchObject({ day: expect.any(Number) as number });
    expect(adapted.forecastRules[0]).toMatchObject({ productId: "gum", baseTarget: 30 });
    expect(await read<{ params: number }>(adaptationRoute.DELETE())).toEqual({ params: 5 });
    const reset = await read<AdaptationDto>(adaptationRoute.GET(get("/adaptation?shopId=1")));
    expect(reset.lastResetDay).toBe(5);
    await fails(adaptationRoute.GET(get("/adaptation?shopId=3")), 404, "shop_not_found");
  });
});

describe("respond", () => {
  afterEach(() => {
    logger.resetSink();
  });

  it("maps domain errors to statuses and hides unexpected failures", async () => {
    await fails(
      respond(() => {
        throw new DomainError("missing", "Нет такого", "not_found");
      }),
      404,
      "missing",
      "Нет такого",
    );
    const records: string[] = [];
    logger.setSink((record) => records.push(record.message));
    await fails(
      respond(() => {
        throw new Error("disk is on fire");
      }),
      500,
      "internal",
    );
    expect(records).toEqual(["request failed"]);
  });
});
