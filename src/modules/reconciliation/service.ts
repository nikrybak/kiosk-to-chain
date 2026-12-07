import {
  applyOperation,
  emptyTotals,
  moneyTotalFields,
  networkScope,
  startingTotals,
  totalFieldLabels,
  totalFields,
  type Scope,
  type Totals,
} from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";

import type { ReconciliationRepository } from "./repository";
import type {
  JournalLine,
  ReconciliationReport,
  ReconciliationRow,
  StoredDailyTotals,
} from "./types";

export const reconciliationLabels = {
  stock: "Остаток товара, шт",
  days: "Дней с совпавшими итогами",
  missingDays: "Дней без снимка итогов",
  missingScopes: "Точек без строки итогов",
  orphanStock: "Товаров без строки остатка",
  cashChain: "Разрывов в цепочке денег",
  stockChain: "Разрывов в цепочке остатков",
} as const;

const moneyFields = new Set<string>(moneyTotalFields);

function row(
  metric: string,
  scope: Scope,
  unit: ReconciliationRow["unit"],
  byTotals: number,
  byRecords: number,
): ReconciliationRow {
  const difference = byTotals - byRecords;
  return { metric, scope, unit, byTotals, byRecords, difference, ok: difference === 0 };
}

function sameTotals(left: Totals, right: Totals): boolean {
  return totalFields.every((field) => left[field] === right[field]);
}

function stockKey(shopId: number, productId: string): string {
  return `${shopId}:${productId}`;
}

function lineDelta(line: JournalLine): number {
  return line.type === "sale" ? -line.qty : line.qty;
}

export class ReconciliationService {
  constructor(private readonly repository: ReconciliationRepository) {}

  run(startingCash: Kopecks): ReconciliationReport {
    const opening = (scope: Scope): Totals =>
      scope === networkScope ? startingTotals(startingCash) : emptyTotals;
    const running = new Map<Scope, Totals>();
    const history = new Map<Scope, { day: number; totals: Totals }[]>();
    let previousCash: number = startingCash;
    let cashBreaks = 0;
    let operations = 0;
    for (const operation of this.repository.operations()) {
      operations += 1;
      if (
        operation.cashBefore !== previousCash ||
        operation.cashAfter !== operation.cashBefore + operation.amount
      ) {
        cashBreaks += 1;
      }
      previousCash = operation.cashAfter;
      for (const scope of [operation.shopId, networkScope]) {
        const next = applyOperation(running.get(scope) ?? opening(scope), operation);
        running.set(scope, next);
        const days = history.get(scope) ?? [];
        const last = days.at(-1);
        if (last?.day === operation.day) {
          last.totals = next;
        } else {
          days.push({ day: operation.day, totals: next });
        }
        history.set(scope, days);
      }
    }

    const stock = new Map<string, number>();
    let lines = 0;
    let stockBreaks = 0;
    for (const line of this.repository.lines()) {
      lines += 1;
      const key = stockKey(line.shopId, line.productId);
      const before = stock.get(key) ?? 0;
      const after = before + lineDelta(line);
      if (line.stockBefore !== before || line.stockAfter !== after) {
        stockBreaks += 1;
      }
      stock.set(key, after);
    }

    const storedTotals = this.repository.totals();
    const totalsRows = storedTotals.flatMap((stored) =>
      totalFields.map((field) =>
        row(
          totalFieldLabels[field],
          stored.scope,
          moneyFields.has(field) ? "money" : "count",
          stored.totals[field],
          (running.get(stored.scope) ?? opening(stored.scope))[field],
        ),
      ),
    );
    const missingScopes = [...running.keys()].filter(
      (scope) => !storedTotals.some((stored) => stored.scope === scope),
    );

    const daily = this.repository.dailyTotals();
    const matchedDays = daily.filter((stored) =>
      sameTotals(stored.totals, this.recomputedAt(history, stored, opening)),
    ).length;
    const storedDayKeys = new Set(daily.map((stored) => `${stored.scope}:${String(stored.day)}`));
    const missingDays = [...history.entries()].flatMap(([scope, days]) =>
      days.filter((entry) => !storedDayKeys.has(`${scope}:${entry.day}`)),
    ).length;

    const storedStock = this.repository.stock();
    const stockRows = storedStock.map((item) =>
      row(
        reconciliationLabels.stock,
        item.shopId,
        "count",
        item.qty,
        stock.get(stockKey(item.shopId, item.productId)) ?? 0,
      ),
    );
    const orphanStock = [...stock.keys()].filter(
      (key) => !storedStock.some((item) => stockKey(item.shopId, item.productId) === key),
    ).length;

    const summaryRows = [
      row(reconciliationLabels.days, networkScope, "count", daily.length, matchedDays),
      row(reconciliationLabels.missingDays, networkScope, "count", 0, missingDays),
      row(reconciliationLabels.missingScopes, networkScope, "count", 0, missingScopes.length),
      row(reconciliationLabels.orphanStock, networkScope, "count", 0, orphanStock),
      row(reconciliationLabels.cashChain, networkScope, "count", 0, cashBreaks),
      row(reconciliationLabels.stockChain, networkScope, "count", 0, stockBreaks),
    ];
    const rows = [...totalsRows, ...summaryRows];
    const mismatches = [...rows, ...stockRows].filter((item) => !item.ok);
    return {
      ok: mismatches.length === 0,
      operations,
      lines,
      days: daily.length,
      rows,
      mismatches,
    };
  }

  private recomputedAt(
    history: ReadonlyMap<Scope, readonly { day: number; totals: Totals }[]>,
    stored: StoredDailyTotals,
    opening: (scope: Scope) => Totals,
  ): Totals {
    const days = history.get(stored.scope) ?? [];
    return days.findLast((entry) => entry.day <= stored.day)?.totals ?? opening(stored.scope);
  }
}
