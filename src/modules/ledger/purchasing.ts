import { getProduct, type ProductId } from "~/modules/catalog";
import { accountingConfig } from "~/modules/config";
import type { EventService, GameEvent } from "~/modules/events";
import {
  assertFits,
  assertQuantity,
  type InventoryService,
  type ShopId,
} from "~/modules/inventory";
import { applyPercentDiscount, multiply, sum, type Kopecks } from "~/modules/money";

import { EmptyOperationError } from "./errors";
import type { LedgerService } from "./service";
import type { LineDraft, Operation, OperationSource } from "./types";

export type PurchaseItem = {
  readonly productId: ProductId;
  readonly qty: number;
};

export type PurchaseRequest = {
  readonly day: number;
  readonly shopId: ShopId;
  readonly source: OperationSource;
  readonly ruleId: number | null;
  readonly items: readonly PurchaseItem[];
};

export type PurchaseTerms = {
  readonly capacity: number;
  readonly discountPercent: number;
};

export type PurchaseDone = {
  readonly status: "done";
  readonly operation: Operation;
  readonly partial: boolean;
};

export type PurchaseAttempt =
  | PurchaseDone
  | {
      readonly status: "rejected";
      readonly need: Kopecks;
      readonly have: Kopecks;
      readonly lines: readonly LineDraft[];
    };

export type PurchaseOutcome =
  | PurchaseDone
  | {
      readonly status: "rejected";
      readonly need: Kopecks;
      readonly have: Kopecks;
      readonly event: GameEvent;
    };

export type PurchasingOptions = {
  readonly partialWhenShort: boolean;
};

export function supplierUnitCost(productId: ProductId, terms: PurchaseTerms): Kopecks {
  return applyPercentDiscount(getProduct(productId).supplierPrice, terms.discountPercent);
}

export class PurchaseService {
  constructor(
    private readonly ledger: LedgerService,
    private readonly inventory: InventoryService,
    private readonly events: EventService,
    private readonly options: PurchasingOptions = {
      partialWhenShort: accountingConfig.partialWhenShort,
    },
  ) {}

  quote(request: PurchaseRequest, terms: PurchaseTerms): readonly LineDraft[] {
    if (request.items.length === 0) {
      throw new EmptyOperationError();
    }
    const planned = new Map<ProductId, number>();
    return request.items.map((item) => {
      assertQuantity(item.qty);
      const stocked = this.inventory.require(request.shopId, item.productId);
      const already = planned.get(item.productId) ?? 0;
      assertFits({ ...stocked, qty: stocked.qty + already }, item.qty, terms.capacity);
      planned.set(item.productId, already + item.qty);
      return {
        productId: item.productId,
        qty: item.qty,
        unitPrice: supplierUnitCost(item.productId, terms),
      };
    });
  }

  tryPurchase(request: PurchaseRequest, terms: PurchaseTerms): PurchaseAttempt {
    const lines = this.quote(request, terms);
    const need = sum(lines.map((line) => multiply(line.unitPrice, line.qty)));
    const have = this.ledger.cash();
    const affordable = need <= have ? lines : this.shrink(lines, have);
    if (affordable.length === 0) {
      return { status: "rejected", need, have, lines };
    }
    const operation = this.ledger.post({
      type: "purchase",
      day: request.day,
      shopId: request.shopId,
      source: request.source,
      ruleId: request.ruleId,
      lines: affordable,
    });
    return { status: "done", operation, partial: affordable !== lines };
  }

  purchase(request: PurchaseRequest, terms: PurchaseTerms): PurchaseOutcome {
    const attempt = this.tryPurchase(request, terms);
    if (attempt.status === "done") {
      return attempt;
    }
    const event = this.events.record({
      day: request.day,
      shopId: request.shopId,
      type: "purchase_rejected",
      ruleId: request.ruleId,
      productId: attempt.lines.length === 1 ? attempt.lines[0].productId : null,
      payload: {
        need: attempt.need,
        have: attempt.have,
        units: attempt.lines.reduce((total, line) => total + line.qty, 0),
      },
    });
    return { status: "rejected", need: attempt.need, have: attempt.have, event };
  }

  private shrink(lines: readonly LineDraft[], cash: Kopecks): readonly LineDraft[] {
    if (!this.options.partialWhenShort) {
      return [];
    }
    let left: number = cash;
    const result: LineDraft[] = [];
    for (const line of lines) {
      const qty = Math.min(line.qty, Math.floor(left / line.unitPrice));
      if (qty > 0) {
        result.push({ ...line, qty });
        left -= qty * line.unitPrice;
      }
    }
    return result;
  }
}
