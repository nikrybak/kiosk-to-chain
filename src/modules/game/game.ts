import { forecastTarget, type Rule, type RuleInput, type RuleLimits } from "~/modules/automation";
import { getProduct } from "~/modules/catalog";
import { automationConfig, gameConfig } from "~/modules/config";
import type { EventQuery } from "~/modules/events";
import { describeEvent, type FeedEntry } from "~/modules/feed";
import type { ShopId, StockItem, StockQuery } from "~/modules/inventory";
import {
  networkScope,
  NotEnoughCashError,
  supplierUnitCost,
  type Operation,
  type OperationQuery,
  type PurchaseDone,
  type PurchaseItem,
  type Scope,
} from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";
import { mapPage, type Page } from "~/modules/paging";
import { Database } from "~/modules/persistence";
import type { Expansion } from "~/modules/progression";
import type { ReconciliationReport } from "~/modules/reconciliation";
import type { PeriodReport } from "~/modules/reports";
import type {
  CustomerOutcome,
  DaySummary,
  GenerationSummary,
  SaleOutcome,
} from "~/modules/simulation";

import { createServices, startGame, type ServiceOptions, type Services } from "./services";
import type { AdaptationView, GameView, PriceCommand, PurchaseCommand, ShopView } from "./types";

export class Game {
  constructor(private readonly services: Services) {
    if (!services.progression.isStarted()) {
      startGame(services, gameConfig.defaultSeed, gameConfig.startingCash);
    }
  }

  static open(path: string, options: ServiceOptions = {}): Game {
    return new Game(createServices(Database.open(path), options));
  }

  close(): void {
    this.services.database.close();
  }

  newGame(seed: number = gameConfig.defaultSeed): GameView {
    this.services.database.transaction(() => {
      this.services.database.clear();
      startGame(this.services, seed, gameConfig.startingCash);
    });
    return this.view();
  }

  view(): GameView {
    const { progression, ledger, reports } = this.services;
    const state = progression.state();
    return {
      state,
      stage: progression.stage(),
      network: ledger.totals(networkScope),
      today: reports.period(networkScope, state.day, state.day),
      shops: progression.shops().map((shop) => this.shopView(shop.id, state.day)),
      options: progression.options(),
    };
  }

  purchase(command: PurchaseCommand): PurchaseDone {
    const outcome = this.write(() =>
      this.services.purchases.purchase(
        {
          day: this.day(),
          shopId: this.services.progression.shop(command.shopId).id,
          source: "player",
          ruleId: null,
          items: command.items,
        },
        this.services.progression.terms(),
      ),
    );
    if (outcome.status === "rejected") {
      throw new NotEnoughCashError(outcome.need, outcome.have);
    }
    return outcome;
  }

  suggestPurchase(shopId: ShopId): readonly PurchaseItem[] {
    const { adaptation, inventory, ledger, progression } = this.services;
    const terms = progression.terms();
    const wanted = inventory
      .list(progression.shop(shopId).id)
      .map((item) => {
        const demand = adaptation.demand(shopId, item.productId);
        const target = Math.min(
          terms.capacity,
          forecastTarget(demand, automationConfig.defaultCoverDays),
        );
        return { productId: item.productId, demand, qty: target - item.qty };
      })
      .filter((line) => line.qty > 0)
      .sort((left, right) => right.demand - left.demand);
    let budget: number = ledger.cash();
    return wanted.flatMap((line) => {
      const unitCost = supplierUnitCost(line.productId, terms);
      const qty = Math.min(line.qty, Math.floor(budget / unitCost));
      budget -= qty * unitCost;
      return qty > 0 ? [{ productId: line.productId, qty }] : [];
    });
  }

  serveCustomer(shopId: ShopId): CustomerOutcome {
    return this.write(() => this.services.simulation.serveCustomer(shopId));
  }

  sell(shopId: ShopId, productId: StockItem["productId"], qty: number): SaleOutcome {
    return this.write(() => this.services.simulation.sell(shopId, productId, qty));
  }

  nextDay(): DaySummary {
    return this.write(() => this.services.simulation.closeDay());
  }

  generate(days: number): GenerationSummary {
    return this.write(() => this.services.simulation.generate(days));
  }

  withdraw(amount: Kopecks): Operation {
    return this.write(() =>
      this.services.ledger.post({
        type: "withdrawal",
        day: this.day(),
        shopId: gameConfig.headShopId,
        source: "player",
        ruleId: null,
        amount,
      }),
    );
  }

  advance(): Expansion {
    return this.write(() => this.services.progression.advance());
  }

  openShop(): Expansion {
    return this.write(() => this.services.progression.openShop());
  }

  setPrice(command: PriceCommand): StockItem {
    return this.write(() => {
      const before = this.services.inventory.require(command.shopId, command.productId);
      const item = this.services.inventory.setPrice(
        command.shopId,
        command.productId,
        command.price,
      );
      this.services.events.record({
        day: this.day(),
        shopId: command.shopId,
        productId: command.productId,
        type: "price_changed",
        payload: { from: before.price, to: item.price },
      });
      return item;
    });
  }

  products(query: StockQuery): Page<StockItem> {
    return this.services.inventory.page(query);
  }

  operations(query: OperationQuery): Page<Operation> {
    return this.services.ledger.page(query);
  }

  operation(id: number): Operation {
    return this.services.ledger.require(id);
  }

  report(scope: Scope, from: number, to: number): PeriodReport {
    return this.services.reports.period(scope, from, to);
  }

  dailyReports(scope: Scope, from: number, to: number): readonly PeriodReport[] {
    return this.services.reports.daily(scope, from, to);
  }

  reconcile(): ReconciliationReport {
    return this.services.reconciliation.run(this.services.progression.state().startingCash);
  }

  rules(shopId: ShopId | null): readonly Rule[] {
    return this.services.automation.list(shopId);
  }

  createRule(input: RuleInput): Rule {
    return this.write(() => {
      this.services.progression.shop(input.shopId);
      return this.services.automation.create(input, this.day(), this.ruleLimits());
    });
  }

  updateRule(id: number, patch: Partial<Omit<RuleInput, "shopId">>): Rule {
    return this.write(() => this.services.automation.update(id, patch, this.ruleLimits()));
  }

  removeRule(id: number): void {
    this.write(() => {
      this.services.automation.remove(id);
    });
  }

  feed(query: EventQuery): Page<FeedEntry> {
    return mapPage(this.services.events.page(query), describeEvent);
  }

  adaptation(shopId: ShopId): AdaptationView {
    const { adaptation, automation, progression } = this.services;
    progression.shop(shopId);
    return {
      shopId,
      demand: adaptation.params(shopId).map((param) => ({
        param,
        recent: adaptation.recent(shopId, param.productId),
      })),
      forecastRules: automation
        .list(shopId)
        .filter((rule) => rule.targetMode === "forecast")
        .map((rule) => {
          const base = getProduct(rule.productId).baseDemand;
          const demand = adaptation.demand(shopId, rule.productId);
          return {
            rule,
            demand,
            base,
            baseTarget: forecastTarget(base, rule.coverDays),
            target: forecastTarget(demand, rule.coverDays),
          };
        }),
      lastReset: adaptation.lastReset(),
    };
  }

  resetAdaptation(): number {
    return this.write(() => {
      const day = this.day();
      const params = this.services.adaptation.reset(day);
      this.services.events.record({ day, type: "adaptation_reset", payload: { params } });
      return params;
    });
  }

  private shopView(shopId: ShopId, day: number): ShopView {
    const { progression, ledger, reports, inventory, automation } = this.services;
    const shop = progression.shop(shopId);
    return {
      shop,
      totals: ledger.totals(shopId),
      today: reports.period(shopId, day, day),
      stock: inventory.list(shopId),
      queue: shop.customersPlanned - shop.customersServed,
      rules: automation.list(shopId).length,
    };
  }

  private ruleLimits(): RuleLimits {
    const stage = this.services.progression.stage();
    return { maxRulesPerShop: stage.maxRulesPerShop, capacity: stage.capacityPerProduct };
  }

  private day(): number {
    return this.services.progression.state().day;
  }

  private write<T>(work: () => T): T {
    return this.services.database.transaction(work);
  }
}
