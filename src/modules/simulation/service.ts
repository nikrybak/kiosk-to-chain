import type { AdaptationService } from "~/modules/adaptation";
import type { AutomationService, RuleCheck } from "~/modules/automation";
import { getProduct, type ProductId } from "~/modules/catalog";
import { gameConfig } from "~/modules/config";
import type { EventService } from "~/modules/events";
import type { InventoryService, ShopId } from "~/modules/inventory";
import {
  networkScope,
  type LedgerService,
  type PurchaseTerms,
  type Totals,
} from "~/modules/ledger";
import { add, subtract, sum, zero, type Kopecks } from "~/modules/money";
import type { GameState, ProgressionService, Shop } from "~/modules/progression";
import type { ReportService } from "~/modules/reports";

import { chooseWish, plannedCustomers } from "./customers";
import { InvalidDaysError, NoCustomersError } from "./errors";
import type { CustomerOutcome, DaySummary, GenerationSummary, Offer, SaleOutcome } from "./types";

type Expense = "rent" | "salary";

type DayCounters = {
  customers: number;
  sales: number;
  unitsSold: number;
  unitsLost: number;
  rulesFired: number;
  rulesSkipped: number;
};

function emptyCounters(): DayCounters {
  return { customers: 0, sales: 0, unitsSold: 0, unitsLost: 0, rulesFired: 0, rulesSkipped: 0 };
}

function countChecks(counters: DayCounters, checks: readonly RuleCheck[]): void {
  for (const check of checks) {
    if (check.status === "fired") {
      counters.rulesFired += 1;
    } else {
      counters.rulesSkipped += 1;
    }
  }
}

export class SimulationService {
  constructor(
    private readonly progression: ProgressionService,
    private readonly inventory: InventoryService,
    private readonly ledger: LedgerService,
    private readonly automation: AutomationService,
    private readonly adaptation: AdaptationService,
    private readonly events: EventService,
    private readonly reports: ReportService,
    private readonly clock: () => number = () => performance.now(),
  ) {}

  offers(shopId: ShopId): readonly Offer[] {
    const demand = new Map(
      this.adaptation.params(shopId).map((param) => [param.productId, param.demand]),
    );
    return this.inventory.list(shopId).map((item) => ({
      productId: item.productId,
      demand: demand.get(item.productId) ?? 0,
      basePrice: getProduct(item.productId).basePrice,
      price: item.price,
    }));
  }

  openDay(): void {
    const state = this.progression.state();
    const terms = this.progression.terms();
    const flow = this.progression.stage().customerFlow;
    for (const shop of this.progression.shops()) {
      this.progression.saveShop({
        ...shop,
        customersPlanned: plannedCustomers(state.seed, state.day, shop.id, flow),
        customersServed: 0,
      });
      this.inventory.resetDay(shop.id);
      this.automation.checkShop(shop.id, state.day, terms);
    }
  }

  serveCustomer(shopId: ShopId): CustomerOutcome {
    const state = this.progression.state();
    const shop = this.progression.shop(shopId);
    if (shop.customersServed >= shop.customersPlanned) {
      throw new NoCustomersError();
    }
    const outcome = this.serveNext(state, shop, this.progression.terms(), this.offers(shopId));
    this.progression.saveShop({ ...shop, customersServed: shop.customersServed + 1 });
    return outcome;
  }

  sell(shopId: ShopId, productId: ProductId, qty: number): SaleOutcome {
    const state = this.progression.state();
    const item = this.inventory.require(shopId, productId);
    const operation = this.ledger.post({
      type: "sale",
      day: state.day,
      shopId,
      source: "player",
      ruleId: null,
      lines: [{ productId, qty, unitPrice: item.price }],
    });
    this.inventory.countDemand(shopId, productId, qty, 0);
    const checks = this.automation.check(shopId, productId, state.day, this.progression.terms());
    return { operation, checks };
  }

  closeDay(): DaySummary {
    const counters = emptyCounters();
    const summary = this.closeDayInto(counters);
    this.openDay();
    return summary;
  }

  generate(days: number): GenerationSummary {
    if (!Number.isSafeInteger(days) || days < 1 || days > gameConfig.maxGenerateDays) {
      throw new InvalidDaysError();
    }
    const started = this.clock();
    const fromDay = this.progression.state().day;
    const before = this.ledger.totals(networkScope);
    const counters = emptyCounters();
    let result: Kopecks = zero;
    for (let index = 0; index < days; index += 1) {
      result = add(result, this.closeDayInto(counters).result);
      this.openDay();
    }
    const after = this.ledger.totals(networkScope);
    return {
      days,
      fromDay,
      toDay: fromDay + days - 1,
      ...counters,
      operations: after.operationsCount - before.operationsCount,
      revenue: subtract(after.revenue, before.revenue),
      result,
      cashBefore: before.cash,
      cashAfter: after.cash,
      elapsedMs: Math.round(this.clock() - started),
    };
  }

  private closeDayInto(total: DayCounters): DaySummary {
    const state = this.progression.state();
    const terms = this.progression.terms();
    const stage = this.progression.stage();
    const before = this.ledger.totals(networkScope);
    const counters = emptyCounters();
    const unpaid: Kopecks[] = [];
    for (const opened of this.progression.shops()) {
      let shop = opened;
      const offers = this.offers(shop.id);
      while (shop.customersServed < shop.customersPlanned) {
        const outcome = this.serveNext(state, shop, terms, offers);
        this.count(counters, outcome);
        shop = { ...shop, customersServed: shop.customersServed + 1 };
      }
      shop = this.pay(state, shop, "rent", stage.rentPerDay);
      shop = this.pay(state, shop, "salary", stage.salaryPerDay);
      unpaid.push(shop.rentDebt, shop.salaryDebt);
      this.progression.saveShop(shop);
      this.observe(state, shop.id);
    }
    const summary = this.summarize(state.day, before, counters, sum(unpaid));
    this.events.record({
      day: state.day,
      type: "day_closed",
      payload: {
        customers: summary.customers,
        unitsSold: summary.unitsSold,
        unitsLost: summary.unitsLost,
        revenue: summary.revenue,
        result: summary.result,
        rulesFired: summary.rulesFired,
      },
    });
    this.progression.save({ ...state, day: state.day + 1 });
    for (const key of Object.keys(counters) as (keyof DayCounters)[]) {
      total[key] += counters[key];
    }
    return summary;
  }

  private summarize(
    day: number,
    before: Totals,
    counters: DayCounters,
    unpaid: Kopecks,
  ): DaySummary {
    const after = this.ledger.totals(networkScope);
    return {
      day,
      ...counters,
      operations: after.operationsCount - before.operationsCount,
      revenue: subtract(after.revenue, before.revenue),
      result: this.reports.period(networkScope, day, day).result,
      unpaid,
    };
  }

  private count(counters: DayCounters, outcome: CustomerOutcome): void {
    counters.customers += 1;
    counters.unitsSold += outcome.sold;
    counters.unitsLost += outcome.lost;
    counters.sales += outcome.operation === null ? 0 : 1;
    countChecks(counters, outcome.checks);
  }

  private serveNext(
    state: GameState,
    shop: Shop,
    terms: PurchaseTerms,
    offers: readonly Offer[],
  ): CustomerOutcome {
    const index = shop.customersServed;
    const wish = chooseWish(state.seed, state.day, shop.id, index, offers);
    if (wish === null) {
      return {
        shopId: shop.id,
        index,
        productId: null,
        wanted: 0,
        sold: 0,
        lost: 0,
        operation: null,
        lostEvent: null,
        checks: [],
      };
    }
    const item = this.inventory.require(shop.id, wish.productId);
    const sold = Math.min(wish.qty, item.qty);
    const lost = wish.qty - sold;
    const operation =
      sold > 0
        ? this.ledger.post({
            type: "sale",
            day: state.day,
            shopId: shop.id,
            source: "simulation",
            ruleId: null,
            lines: [{ productId: wish.productId, qty: sold, unitPrice: item.price }],
          })
        : null;
    this.inventory.countDemand(shop.id, wish.productId, sold, lost);
    const lostEvent =
      lost > 0
        ? this.events.record({
            day: state.day,
            shopId: shop.id,
            type: "demand_lost",
            productId: wish.productId,
            payload: { wanted: wish.qty, sold, lost },
          })
        : null;
    const checks = this.automation.check(shop.id, wish.productId, state.day, terms);
    return {
      shopId: shop.id,
      index,
      productId: wish.productId,
      wanted: wish.qty,
      sold,
      lost,
      operation,
      lostEvent,
      checks,
    };
  }

  private pay(state: GameState, shop: Shop, expense: Expense, perDay: Kopecks): Shop {
    const debtKey = expense === "rent" ? "rentDebt" : "salaryDebt";
    const due = add(perDay, shop[debtKey]);
    const cash = this.ledger.cash();
    const paid = due < cash ? due : cash;
    if (paid > 0) {
      this.ledger.post({
        type: expense,
        day: state.day,
        shopId: shop.id,
        source: "system",
        ruleId: null,
        amount: paid,
      });
    }
    const debt = subtract(due, paid);
    if (debt > 0) {
      this.events.record({
        day: state.day,
        shopId: shop.id,
        type: "expense_unpaid",
        payload: { expense, due, paid, debt },
      });
    }
    return { ...shop, [debtKey]: debt };
  }

  private observe(state: GameState, shopId: ShopId): void {
    for (const item of this.inventory.list(shopId)) {
      this.adaptation.observe(shopId, item.productId, item.soldToday + item.lostToday, state.day);
    }
  }
}
