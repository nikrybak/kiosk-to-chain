import { productsForStage } from "~/modules/catalog";
import {
  branchShopName,
  newShopPrice,
  newShopReserve,
  nextStages,
  stageDefinitions,
  stageRequirements,
  type StageId,
  type UpperStageId,
} from "~/modules/config";
import type { Totals } from "~/modules/ledger";
import { add, formatMoney } from "~/modules/money";

import type { Condition, ExpansionOption, GameState } from "./types";

export function nextStage(stage: StageId): UpperStageId | null {
  return nextStages[stage];
}

export function shopName(stage: StageId, id: number, headShopId: number): string {
  return id === headShopId ? stageDefinitions[stage].headShopName : `${branchShopName} №${id}`;
}

function condition(
  id: string,
  label: string,
  unit: Condition["unit"],
  have: number,
  need: number,
): Condition {
  return { id, label, unit, have, need, met: have >= need };
}

export function stageOpenings(from: StageId, to: StageId): readonly string[] {
  const target = stageDefinitions[to];
  const known = new Set(productsForStage(from).map((product) => product.id));
  const added = productsForStage(to).filter((product) => !known.has(product.id));
  const lines = [
    ...(added.length > 0
      ? [`Новые товары: ${added.map((product) => product.name).join(", ")}`]
      : []),
    `Склад до ${target.capacityPerProduct} шт на товар`,
    `Покупателей в день: около ${target.customerFlow}`,
    `До ${target.maxRulesPerShop} правил автозаказа на точку`,
    `Аренда ${formatMoney(target.rentPerDay)} и зарплата ${formatMoney(target.salaryPerDay)} в день`,
    ...(target.supplierDiscountPercent > 0
      ? [`Скидка поставщика ${target.supplierDiscountPercent}%`]
      : []),
  ];
  return [...lines, ...target.openings];
}

export function stageOption(state: GameState, network: Totals): ExpansionOption | null {
  const to = nextStage(state.stage);
  if (to === null) {
    return null;
  }
  const requirement = stageRequirements[to];
  const conditions = [
    condition("cash", "Деньги магазина", "money", network.cash, requirement.minCash),
    condition("revenue", "Выручка за всё время", "money", network.revenue, requirement.minRevenue),
    condition(
      "days",
      `Дней на этапе "${stageDefinitions[state.stage].name}"`,
      "days",
      state.day - state.stageSinceDay,
      requirement.minDaysOnPreviousStage,
    ),
  ];
  return {
    kind: "stage",
    title: `Перейти на этап "${stageDefinitions[to].name}"`,
    price: requirement.price,
    conditions,
    openings: stageOpenings(state.stage, to),
    ready: conditions.every((item) => item.met),
  };
}

export function shopOption(
  state: GameState,
  network: Totals,
  shops: number,
): ExpansionOption | null {
  const stage = stageDefinitions[state.stage];
  if (stage.maxShops <= 1) {
    return null;
  }
  const conditions = [
    condition(
      "cash",
      "Деньги на точку и первый завоз",
      "money",
      network.cash,
      add(newShopPrice, newShopReserve),
    ),
    condition("shops", "Свободных мест в сети", "shops", stage.maxShops - shops, 1),
  ];
  return {
    kind: "shop",
    title: "Открыть новую точку сети",
    price: newShopPrice,
    conditions,
    openings: [
      "Отдельные остатки, журнал и правила",
      `После открытия остаётся не меньше ${formatMoney(newShopReserve)} на первый завоз`,
      `Покупателей в день: около ${stage.customerFlow}`,
      `Аренда ${formatMoney(stage.rentPerDay)} и зарплата ${formatMoney(stage.salaryPerDay)} в день`,
    ],
    ready: conditions.every((item) => item.met),
  };
}
