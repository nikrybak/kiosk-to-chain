import type { SkipReason } from "~/modules/automation";
import { getProduct } from "~/modules/catalog";
import { stageDefinitions, type StageId } from "~/modules/config";
import type { EventPayload, EventType, GameEvent } from "~/modules/events";
import {
  formatDecimal,
  formatMoney,
  formatSignedMoney,
  kopecks,
  subtract,
  type Kopecks,
} from "~/modules/money";

import { eventTypeLabels, expenseLabels, skipReasonLabels } from "./labels";
import type { FeedEntry, FeedTone } from "./types";

type Described = { readonly tone: FeedTone; readonly title: string; readonly text: string };

type Reader = {
  readonly count: (key: string) => number;
  readonly money: (key: string) => Kopecks;
  readonly word: (key: string) => string;
};

function reader(payload: EventPayload): Reader {
  return {
    count: (key) => Number(payload[key]),
    money: (key) => kopecks(Number(payload[key])),
    word: (key) => String(payload[key]),
  };
}

function stageName(id: string): string {
  return stageDefinitions[id as StageId].name;
}

function subject(event: GameEvent): string {
  return event.productId === null ? "Заказ" : getProduct(event.productId).name;
}

function ruleTitle(event: GameEvent, verb: string): string {
  return `Правило №${String(event.ruleId)} ${verb}`;
}

const describers: Readonly<Record<EventType, (event: GameEvent, read: Reader) => Described>> = {
  purchase_rejected: (event, read) => ({
    tone: "loss",
    title: eventTypeLabels.purchase_rejected,
    text: `${subject(event)}: нужно ${formatMoney(read.money("need"))}, есть ${formatMoney(read.money("have"))}, не хватает ${formatMoney(subtract(read.money("need"), read.money("have")))}. Деньги и остатки не изменились`,
  }),
  demand_lost: (event, read) => ({
    tone: "warn",
    title: read.count("sold") === 0 ? "Покупатель ушёл без товара" : eventTypeLabels.demand_lost,
    text: `${subject(event)}: хотел ${String(read.count("wanted"))} шт, продано ${String(read.count("sold"))}, не хватило ${String(read.count("lost"))}`,
  }),
  rule_fired: (event, read) => ({
    tone: "rule",
    title: ruleTitle(event, "сработало"),
    text: `${subject(event)}: остаток ${String(read.count("stockBefore"))} меньше ${String(read.count("threshold"))}, заказано ${String(read.count("qty"))} шт на ${formatMoney(read.money("amount"))}, стало ${String(read.count("stockAfter"))}${read.word("mode") === "forecast" ? `. Цель по прогнозу ${String(read.count("target"))} шт при спросе ${formatDecimal(read.count("demand"))} в день` : ""}`,
  }),
  rule_skipped: (event, read) => ({
    tone: "warn",
    title: ruleTitle(event, "пропущено"),
    text: `${subject(event)}: ${skipReasonLabels[read.word("reason") as SkipReason]}, остаток ${String(read.count("stock"))} шт`,
  }),
  day_closed: (event, read) => ({
    tone: read.money("result") < 0 ? "loss" : "gain",
    title: `День ${String(event.day)} закрыт`,
    text: `Покупателей ${String(read.count("customers"))}, продано ${String(read.count("unitsSold"))} шт, потеряно ${String(read.count("unitsLost"))} шт, выручка ${formatMoney(read.money("revenue"))}, результат ${formatSignedMoney(read.money("result"))}, автозаказов ${String(read.count("rulesFired"))}`,
  }),
  stage_changed: (_event, read) => ({
    tone: "milestone",
    title: `${eventTypeLabels.stage_changed}: ${stageName(read.word("to"))}`,
    text: `Переход из этапа "${stageName(read.word("from"))}" стоил ${formatMoney(read.money("price"))}`,
  }),
  shop_opened: (_event, read) => ({
    tone: "milestone",
    title: `${eventTypeLabels.shop_opened}: ${read.word("name")}`,
    text: `Вложено ${formatMoney(read.money("price"))}, у точки свои остатки и журнал`,
  }),
  price_changed: (event, read) => ({
    tone: "info",
    title: eventTypeLabels.price_changed,
    text: `${subject(event)}: было ${formatMoney(read.money("from"))}, стало ${formatMoney(read.money("to"))}`,
  }),
  adaptation_reset: (_event, read) => ({
    tone: "info",
    title: eventTypeLabels.adaptation_reset,
    text: `Весов спроса вернулось к базе: ${String(read.count("params"))}. Проведённые операции не изменились`,
  }),
  expense_unpaid: (_event, read) => ({
    tone: "loss",
    title: `Не хватило на ${expenseLabels[read.word("expense") as keyof typeof expenseLabels]}`,
    text: `Нужно ${formatMoney(read.money("due"))}, оплачено ${formatMoney(read.money("paid"))}, долг ${formatMoney(read.money("debt"))} добавится к расходам следующего дня`,
  }),
};

export function describeEvent(event: GameEvent): FeedEntry {
  const described = describers[event.type](event, reader(event.payload));
  return {
    id: event.id,
    day: event.day,
    shopId: event.shopId,
    productId: event.productId,
    ruleId: event.ruleId,
    operationId: event.operationId,
    type: event.type,
    ...described,
  };
}
