import { describe, expect, it } from "vitest";

import type { EventPayload, EventType, GameEvent } from "~/modules/events";
import { rubles } from "~/modules/money";

import { describeEvent, type FeedTone } from ".";

function event(
  type: EventType,
  payload: EventPayload,
  links: Partial<Pick<GameEvent, "productId" | "ruleId">> = {},
): GameEvent {
  return {
    id: 7,
    day: 3,
    shopId: 1,
    productId: null,
    ruleId: null,
    operationId: null,
    type,
    payload,
    ...links,
  };
}

function expectEntry(source: GameEvent, tone: FeedTone, title: string, text: string): void {
  expect(describeEvent(source)).toEqual({
    id: 7,
    day: 3,
    shopId: 1,
    productId: source.productId,
    ruleId: source.ruleId,
    operationId: null,
    type: source.type,
    tone,
    title,
    text,
  });
}

describe("describeEvent", () => {
  it("explains a rejected purchase with the shortage", () => {
    expectEntry(
      event("purchase_rejected", { need: rubles(500), have: rubles(120), units: 10 }),
      "loss",
      "Заказ отклонён",
      "Заказ: нужно 500 ₽, есть 120 ₽, не хватает 380 ₽. Деньги и остатки не изменились",
    );
  });

  it("tells apart a customer who left empty-handed and a partial sale", () => {
    expectEntry(
      event("demand_lost", { wanted: 2, sold: 0, lost: 2 }, { productId: "water" }),
      "warn",
      "Покупатель ушёл без товара",
      "Вода 0,5 л: хотел 2 шт, продано 0, не хватило 2",
    );
    expect(
      describeEvent(event("demand_lost", { wanted: 3, sold: 1, lost: 2 }, { productId: "water" }))
        .title,
    ).toBe("Потерянный спрос");
  });

  it("shows what a fired rule changed and why for forecast rules", () => {
    const payload = {
      threshold: 5,
      target: 20,
      mode: "fixed",
      qty: 17,
      stockBefore: 3,
      stockAfter: 20,
      amount: rubles(510),
      demand: 6,
    };
    expectEntry(
      event("rule_fired", payload, { productId: "water", ruleId: 2 }),
      "rule",
      "Правило №2 сработало",
      "Вода 0,5 л: остаток 3 меньше 5, заказано 17 шт на 510 ₽, стало 20",
    );
    expect(
      describeEvent(
        event(
          "rule_fired",
          { ...payload, mode: "forecast", target: 34, demand: 11.25 },
          {
            productId: "water",
            ruleId: 2,
          },
        ),
      ).text,
    ).toBe(
      "Вода 0,5 л: остаток 3 меньше 5, заказано 17 шт на 510 ₽, стало 20. Цель по прогнозу 34 шт при спросе 11,25 в день",
    );
  });

  it("names the reason of a skipped rule", () => {
    expectEntry(
      event(
        "rule_skipped",
        { reason: "no_cash", stock: 2, threshold: 5 },
        {
          productId: "water",
          ruleId: 4,
        },
      ),
      "warn",
      "Правило №4 пропущено",
      "Вода 0,5 л: не хватает денег на заказ, повтор на следующей проверке, остаток 2 шт",
    );
  });

  it("colors the day by its result", () => {
    const payload = {
      customers: 26,
      unitsSold: 40,
      unitsLost: 3,
      revenue: rubles(2_400),
      result: rubles(700),
      rulesFired: 1,
    };
    expectEntry(
      event("day_closed", payload),
      "gain",
      "День 3 закрыт",
      "Покупателей 26, продано 40 шт, потеряно 3 шт, выручка 2 400 ₽, результат +700 ₽, автозаказов 1",
    );
    expect(describeEvent(event("day_closed", { ...payload, result: rubles(-50) })).tone).toBe(
      "loss",
    );
  });

  it("describes growth of the business", () => {
    expectEntry(
      event("stage_changed", { from: "kiosk", to: "shop", price: rubles(20_000) }),
      "milestone",
      "Новый этап: Магазин",
      'Переход из этапа "Ларёк" стоил 20 000 ₽',
    );
    expectEntry(
      event("shop_opened", { name: "Магазин сети 2", price: rubles(60_000) }),
      "milestone",
      "Новая точка: Магазин сети 2",
      "Вложено 60 000 ₽, у точки свои остатки и журнал",
    );
  });

  it("describes price changes, adaptation resets and unpaid expenses", () => {
    expectEntry(
      event("price_changed", { from: rubles(50), to: rubles(60) }, { productId: "water" }),
      "info",
      "Новая цена",
      "Вода 0,5 л: было 50 ₽, стало 60 ₽",
    );
    expectEntry(
      event("adaptation_reset", { params: 5 }),
      "info",
      "Сброс адаптации",
      "Весов спроса вернулось к базе: 5. Проведённые операции не изменились",
    );
    expectEntry(
      event("expense_unpaid", {
        expense: "salary",
        due: rubles(1_500),
        paid: rubles(1_000),
        debt: rubles(500),
      }),
      "loss",
      "Не хватило на зарплату",
      "Нужно 1 500 ₽, оплачено 1 000 ₽, долг 500 ₽ добавится к расходам следующего дня",
    );
  });
});
