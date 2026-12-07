import { accountingConfig } from "~/modules/config";
import { issue, receive, type InventoryService, type StockItem } from "~/modules/inventory";
import { add, multiply, negate, sum, zero, type Kopecks } from "~/modules/money";
import type { Page } from "~/modules/paging";

import {
  EmptyOperationError,
  InvalidAmountError,
  NotEnoughCashError,
  OperationNotFoundError,
  TooManyLinesError,
} from "./errors";
import type { LedgerRepository } from "./repository";
import { applyOperation, emptyTotals, startingTotals } from "./totals";
import {
  networkScope,
  type GoodsDraft,
  type MoneyDraft,
  type Operation,
  type OperationDraft,
  type OperationLine,
  type OperationQuery,
  type Scope,
  type Totals,
} from "./types";

type Prepared = {
  readonly amount: Kopecks;
  readonly cost: Kopecks;
  readonly units: number;
  readonly lines: readonly OperationLine[];
  readonly items: readonly StockItem[];
};

function isGoodsDraft(draft: OperationDraft): draft is GoodsDraft {
  return draft.type === "purchase" || draft.type === "sale";
}

export class LedgerService {
  constructor(
    private readonly repository: LedgerRepository,
    private readonly inventory: InventoryService,
  ) {}

  openScope(scope: Scope, day: number, cash: Kopecks): void {
    this.repository.saveTotals(scope, startingTotals(cash));
    this.repository.snapshotDay(day, scope);
  }

  totals(scope: Scope): Totals {
    return this.repository.totals(scope) ?? emptyTotals;
  }

  cash(): Kopecks {
    return this.totals(networkScope).cash;
  }

  totalsAt(scope: Scope, day: number): Totals {
    return this.repository.totalsAt(scope, day) ?? emptyTotals;
  }

  post(draft: OperationDraft): Operation {
    const prepared = isGoodsDraft(draft) ? this.prepareGoods(draft) : this.prepareMoney(draft);
    const cashBefore = this.cash();
    const cashAfter = add(cashBefore, prepared.amount);
    if (cashAfter < 0) {
      throw new NotEnoughCashError(negate(prepared.amount), cashBefore);
    }
    for (const item of prepared.items) {
      this.inventory.save(item);
    }
    const operation = this.repository.insert({
      day: draft.day,
      shopId: draft.shopId,
      type: draft.type,
      source: draft.source,
      ruleId: draft.ruleId,
      amount: prepared.amount,
      cost: prepared.cost,
      units: prepared.units,
      cashBefore,
      cashAfter,
      lines: prepared.lines,
    });
    for (const scope of [draft.shopId, networkScope]) {
      this.repository.saveTotals(scope, applyOperation(this.totals(scope), operation));
      this.repository.snapshotDay(draft.day, scope);
    }
    return operation;
  }

  require(id: number): Operation {
    const operation = this.repository.find(id);
    if (operation === undefined) {
      throw new OperationNotFoundError(id);
    }
    return operation;
  }

  page(query: OperationQuery): Page<Operation> {
    return this.repository.page(query);
  }

  private prepareGoods(draft: GoodsDraft): Prepared {
    if (draft.lines.length === 0) {
      throw new EmptyOperationError();
    }
    if (draft.lines.length > accountingConfig.maxLinesPerOperation) {
      throw new TooManyLinesError(accountingConfig.maxLinesPerOperation);
    }
    const items = new Map<string, StockItem>();
    const lines = draft.lines.map((line): OperationLine => {
      const current =
        items.get(line.productId) ?? this.inventory.require(draft.shopId, line.productId);
      const isSale = draft.type === "sale";
      const unitCost = isSale ? current.avgCost : line.unitPrice;
      const next = isSale ? issue(current, line.qty) : receive(current, line.qty, line.unitPrice);
      items.set(line.productId, next);
      return {
        productId: line.productId,
        qty: line.qty,
        unitPrice: line.unitPrice,
        unitCost,
        stockBefore: current.qty,
        stockAfter: next.qty,
      };
    });
    const value = sum(lines.map((line) => multiply(line.unitPrice, line.qty)));
    const isSale = draft.type === "sale";
    return {
      amount: isSale ? value : negate(value),
      cost: isSale ? sum(lines.map((line) => multiply(line.unitCost, line.qty))) : zero,
      units: lines.reduce((total, line) => total + line.qty, 0),
      lines,
      items: [...items.values()],
    };
  }

  private prepareMoney(draft: MoneyDraft): Prepared {
    if (!Number.isSafeInteger(draft.amount) || draft.amount <= 0) {
      throw new InvalidAmountError();
    }
    return { amount: negate(draft.amount), cost: zero, units: 0, lines: [], items: [] };
  }
}
