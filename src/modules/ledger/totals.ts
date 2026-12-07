import { add, kopecks, negate, subtract, zero } from "~/modules/money";

import {
  countTotalFields,
  moneyTotalFields,
  type CountTotalField,
  type MoneyTotalField,
  type NewOperation,
  type Totals,
} from "./types";

export const emptyTotals: Totals = {
  cash: zero,
  ownerTaken: zero,
  revenue: zero,
  cogs: zero,
  purchases: zero,
  rent: zero,
  salary: zero,
  expansion: zero,
  salesCount: 0,
  operationsCount: 0,
  unitsSold: 0,
  unitsPurchased: 0,
};

export function startingTotals(cash: Totals["cash"]): Totals {
  return { ...emptyTotals, cash };
}

export function applyOperation(
  totals: Totals,
  operation: Pick<NewOperation, "type" | "amount" | "cost" | "units">,
): Totals {
  const outflow = negate(operation.amount);
  const common = {
    ...totals,
    cash: add(totals.cash, operation.amount),
    operationsCount: totals.operationsCount + 1,
  };
  switch (operation.type) {
    case "sale":
      return {
        ...common,
        revenue: add(totals.revenue, operation.amount),
        cogs: add(totals.cogs, operation.cost),
        salesCount: totals.salesCount + 1,
        unitsSold: totals.unitsSold + operation.units,
      };
    case "purchase":
      return {
        ...common,
        purchases: add(totals.purchases, outflow),
        unitsPurchased: totals.unitsPurchased + operation.units,
      };
    case "rent":
      return { ...common, rent: add(totals.rent, outflow) };
    case "salary":
      return { ...common, salary: add(totals.salary, outflow) };
    case "expansion":
      return { ...common, expansion: add(totals.expansion, outflow) };
    case "withdrawal":
      return { ...common, ownerTaken: add(totals.ownerTaken, outflow) };
  }
}

export function subtractTotals(end: Totals, start: Totals): Totals {
  const money = Object.fromEntries(
    moneyTotalFields.map((field) => [field, subtract(end[field], start[field])]),
  ) as Record<MoneyTotalField, Totals["cash"]>;
  const counts = Object.fromEntries(
    countTotalFields.map((field) => [field, end[field] - start[field]]),
  ) as Record<CountTotalField, number>;
  return { ...money, ...counts };
}

export function totalsFromValues(values: (field: string) => number): Totals {
  const money = Object.fromEntries(
    moneyTotalFields.map((field) => [field, kopecks(values(field))]),
  ) as Record<MoneyTotalField, Totals["cash"]>;
  const counts = Object.fromEntries(
    countTotalFields.map((field) => [field, values(field)]),
  ) as Record<CountTotalField, number>;
  return { ...money, ...counts };
}

export const totalFields: readonly (MoneyTotalField | CountTotalField)[] = [
  ...moneyTotalFields,
  ...countTotalFields,
];
