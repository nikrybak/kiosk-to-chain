import type { AdaptationService } from "~/modules/adaptation";
import type { ProductId } from "~/modules/catalog";
import { automationConfig } from "~/modules/config";
import type { EventService, GameEvent } from "~/modules/events";
import type { InventoryService, ShopId, StockItem } from "~/modules/inventory";
import type { PurchaseService, PurchaseTerms } from "~/modules/ledger";
import { negate } from "~/modules/money";

import { InvalidRuleError, RuleLimitError, RuleNotFoundError, ruleProblems } from "./errors";
import type { RulesRepository } from "./repository";
import type { Rule, RuleCheck, RuleInput, RuleLimits, SkipReason } from "./types";

export function forecastTarget(demand: number, coverDays: number): number {
  return Math.max(1, Math.ceil(demand * coverDays));
}

export class AutomationService {
  constructor(
    private readonly repository: RulesRepository,
    private readonly inventory: InventoryService,
    private readonly purchases: PurchaseService,
    private readonly adaptation: AdaptationService,
    private readonly events: EventService,
  ) {}

  list(shopId: ShopId | null): readonly Rule[] {
    return this.repository.list(shopId);
  }

  require(id: number): Rule {
    const rule = this.repository.find(id);
    if (rule === undefined) {
      throw new RuleNotFoundError(id);
    }
    return rule;
  }

  create(input: RuleInput, day: number, limits: RuleLimits): Rule {
    this.validate(input, limits);
    if (this.repository.count(input.shopId) >= limits.maxRulesPerShop) {
      throw new RuleLimitError(limits.maxRulesPerShop);
    }
    return this.repository.insert({
      ...input,
      createdDay: day,
      firedCount: 0,
      skippedCount: 0,
      lastSkipDay: null,
      lastSkipReason: null,
    });
  }

  update(id: number, patch: Partial<Omit<RuleInput, "shopId">>, limits: RuleLimits): Rule {
    const rule = { ...this.require(id), ...patch };
    this.validate(rule, limits);
    this.repository.save(rule);
    return rule;
  }

  remove(id: number): void {
    this.require(id);
    this.repository.remove(id);
  }

  target(rule: Rule): number {
    return rule.targetMode === "fixed"
      ? rule.target
      : forecastTarget(this.adaptation.demand(rule.shopId, rule.productId), rule.coverDays);
  }

  check(
    shopId: ShopId,
    productId: ProductId,
    day: number,
    terms: PurchaseTerms,
  ): readonly RuleCheck[] {
    return this.repository
      .forProduct(shopId, productId)
      .map((rule) => this.apply(rule, day, terms))
      .filter((check) => check !== null);
  }

  checkShop(shopId: ShopId, day: number, terms: PurchaseTerms): readonly RuleCheck[] {
    const products = new Set(
      this.repository
        .list(shopId)
        .filter((rule) => rule.enabled)
        .map((rule) => rule.productId),
    );
    return [...products].flatMap((productId) => this.check(shopId, productId, day, terms));
  }

  private apply(rule: Rule, day: number, terms: PurchaseTerms): RuleCheck | null {
    const item = this.inventory.require(rule.shopId, rule.productId);
    if (item.qty >= rule.threshold) {
      return null;
    }
    const wanted = this.target(rule);
    const qty = Math.min(wanted, terms.capacity) - item.qty;
    if (qty <= 0) {
      return this.skip(rule, day, wanted > terms.capacity ? "capacity" : "stock_ok", item, {
        target: wanted,
      });
    }
    const attempt = this.purchases.tryPurchase(
      {
        day,
        shopId: rule.shopId,
        source: "automation",
        ruleId: rule.id,
        items: [{ productId: rule.productId, qty }],
      },
      terms,
    );
    if (attempt.status === "rejected") {
      return this.skip(rule, day, "no_cash", item, { need: attempt.need, have: attempt.have, qty });
    }
    const bought = attempt.operation.lines.reduce((acc, line) => acc + line.qty, 0);
    const fired = { ...rule, firedCount: rule.firedCount + 1 };
    this.repository.save(fired);
    const event = this.events.record({
      day,
      shopId: rule.shopId,
      type: "rule_fired",
      productId: rule.productId,
      ruleId: rule.id,
      operationId: attempt.operation.id,
      payload: {
        threshold: rule.threshold,
        target: wanted,
        mode: rule.targetMode,
        qty: bought,
        planned: qty,
        stockBefore: item.qty,
        stockAfter: item.qty + bought,
        amount: negate(attempt.operation.amount),
        demand: this.adaptation.demand(rule.shopId, rule.productId),
      },
    });
    return { status: "fired", rule: fired, operation: attempt.operation, event };
  }

  private skip(
    rule: Rule,
    day: number,
    reason: SkipReason,
    item: StockItem,
    details: Readonly<Record<string, number>>,
  ): RuleCheck {
    const fresh = rule.lastSkipDay !== day || rule.lastSkipReason !== reason;
    const skipped: Rule = {
      ...rule,
      skippedCount: rule.skippedCount + 1,
      lastSkipDay: day,
      lastSkipReason: reason,
    };
    this.repository.save(skipped);
    const event: GameEvent | null = fresh
      ? this.events.record({
          day,
          shopId: rule.shopId,
          type: "rule_skipped",
          productId: rule.productId,
          ruleId: rule.id,
          payload: { reason, stock: item.qty, threshold: rule.threshold, ...details },
        })
      : null;
    return { status: "skipped", rule: skipped, reason, event };
  }

  private validate(input: RuleInput, limits: RuleLimits): void {
    this.inventory.require(input.shopId, input.productId);
    if (!Number.isSafeInteger(input.threshold) || input.threshold < automationConfig.minThreshold) {
      throw new InvalidRuleError(ruleProblems.threshold);
    }
    if (input.targetMode === "fixed") {
      if (!Number.isSafeInteger(input.target) || input.target <= input.threshold) {
        throw new InvalidRuleError(ruleProblems.target);
      }
      if (input.target > limits.capacity) {
        throw new InvalidRuleError(ruleProblems.capacity(limits.capacity));
      }
      return;
    }
    if (
      !Number.isSafeInteger(input.coverDays) ||
      input.coverDays < 1 ||
      input.coverDays > automationConfig.maxCoverDays
    ) {
      throw new InvalidRuleError(ruleProblems.coverDays);
    }
  }
}
