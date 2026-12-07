import type { Rule, RuleCheck } from "~/modules/automation";
import { getProduct } from "~/modules/catalog";
import { adaptationConfig, type StageDefinition } from "~/modules/config";
import type { FeedEntry } from "~/modules/feed";
import type { AdaptationView, GameView, ShopView } from "~/modules/game";
import type { StockItem } from "~/modules/inventory";
import {
  operationSourceLabels,
  operationTypeLabels,
  supplierUnitCost,
  type Operation,
  type PurchaseDone,
  type PurchaseItem,
  type PurchaseTerms,
  type Totals,
} from "~/modules/ledger";
import { add } from "~/modules/money";
import type { Page } from "~/modules/paging";
import type { Expansion, ExpansionOption } from "~/modules/progression";
import type { ReconciliationReport } from "~/modules/reconciliation";
import type { PeriodReport } from "~/modules/reports";
import type {
  CustomerOutcome,
  DaySummary,
  GenerationSummary,
  SaleOutcome,
} from "~/modules/simulation";

import type {
  AdaptationDto,
  DaySummaryDto,
  ExpansionOptionDto,
  ExpansionResultDto,
  FeedEntryDto,
  GameDto,
  GenerationDto,
  OperationDto,
  PageDto,
  ProductDto,
  PurchaseResultDto,
  ReconciliationDto,
  ReportDto,
  RuleCheckDto,
  RuleDto,
  SaleResultDto,
  ShopDto,
  StageDto,
  SuggestionDto,
  TotalsDto,
} from "./dto";

export function toPageDto<T, R>(page: Page<T>, map: (item: T) => R): PageDto<R> {
  return { items: page.items.map(map), nextCursor: page.nextCursor };
}

export function toTotalsDto(totals: Totals): TotalsDto {
  return { ...totals };
}

export function toReportDto(report: PeriodReport): ReportDto {
  return { ...report };
}

export function toProductDto(item: StockItem, terms: PurchaseTerms): ProductDto {
  const product = getProduct(item.productId);
  return {
    shopId: item.shopId,
    productId: item.productId,
    name: product.name,
    unit: product.unit,
    color: product.color,
    price: item.price,
    basePrice: product.basePrice,
    unitCost: supplierUnitCost(item.productId, terms),
    avgCost: item.avgCost,
    qty: item.qty,
    capacity: terms.capacity,
    soldToday: item.soldToday,
    lostToday: item.lostToday,
  };
}

function toShopDto(view: ShopView, terms: PurchaseTerms): ShopDto {
  return {
    id: view.shop.id,
    name: view.shop.name,
    openedDay: view.shop.openedDay,
    customersPlanned: view.shop.customersPlanned,
    customersServed: view.shop.customersServed,
    queue: view.queue,
    debt: add(view.shop.rentDebt, view.shop.salaryDebt),
    rules: view.rules,
    totals: toTotalsDto(view.totals),
    today: toReportDto(view.today),
    stock: view.stock.map((item) => toProductDto(item, terms)),
  };
}

function toStageDto(stage: StageDefinition): StageDto {
  return {
    id: stage.id,
    name: stage.name,
    capacityPerProduct: stage.capacityPerProduct,
    customerFlow: stage.customerFlow,
    maxRulesPerShop: stage.maxRulesPerShop,
    rentPerDay: stage.rentPerDay,
    salaryPerDay: stage.salaryPerDay,
    supplierDiscountPercent: stage.supplierDiscountPercent,
    maxShops: stage.maxShops,
  };
}

function toOptionDto(option: ExpansionOption): ExpansionOptionDto {
  return {
    ...option,
    conditions: option.conditions.map((condition) => ({ ...condition })),
  };
}

export function stageTerms(stage: StageDefinition): PurchaseTerms {
  return { capacity: stage.capacityPerProduct, discountPercent: stage.supplierDiscountPercent };
}

export function toGameDto(view: GameView): GameDto {
  const terms = stageTerms(view.stage);
  return {
    seed: view.state.seed,
    day: view.state.day,
    stageSinceDay: view.state.stageSinceDay,
    startingCash: view.state.startingCash,
    stage: toStageDto(view.stage),
    network: toTotalsDto(view.network),
    today: toReportDto(view.today),
    shops: view.shops.map((shop) => toShopDto(shop, terms)),
    options: view.options.map(toOptionDto),
  };
}

export function toOperationDto(operation: Operation): OperationDto {
  return {
    id: operation.id,
    day: operation.day,
    shopId: operation.shopId,
    type: operation.type,
    typeLabel: operationTypeLabels[operation.type],
    source: operation.source,
    sourceLabel: operationSourceLabels[operation.source],
    ruleId: operation.ruleId,
    amount: operation.amount,
    cost: operation.cost,
    units: operation.units,
    cashBefore: operation.cashBefore,
    cashAfter: operation.cashAfter,
    lines: operation.lines.map((line) => ({
      productId: line.productId,
      name: getProduct(line.productId).name,
      qty: line.qty,
      unitPrice: line.unitPrice,
      unitCost: line.unitCost,
      stockBefore: line.stockBefore,
      stockAfter: line.stockAfter,
    })),
  };
}

export function toRuleDto(rule: Rule): RuleDto {
  return { ...rule, productName: getProduct(rule.productId).name };
}

function toRuleCheckDto(check: RuleCheck): RuleCheckDto {
  return check.status === "fired"
    ? {
        status: "fired",
        ruleId: check.rule.id,
        reason: null,
        operation: toOperationDto(check.operation),
      }
    : { status: "skipped", ruleId: check.rule.id, reason: check.reason, operation: null };
}

export function toPurchaseResultDto(done: PurchaseDone): PurchaseResultDto {
  return { operation: toOperationDto(done.operation), partial: done.partial };
}

export function toCustomerResultDto(outcome: CustomerOutcome): SaleResultDto {
  return {
    operation: outcome.operation === null ? null : toOperationDto(outcome.operation),
    productId: outcome.productId,
    wanted: outcome.wanted,
    sold: outcome.sold,
    lost: outcome.lost,
    rules: outcome.checks.map(toRuleCheckDto),
  };
}

export function toSaleResultDto(outcome: SaleOutcome): SaleResultDto {
  const units = outcome.operation.units;
  return {
    operation: toOperationDto(outcome.operation),
    productId: outcome.operation.lines[0].productId,
    wanted: units,
    sold: units,
    lost: 0,
    rules: outcome.checks.map(toRuleCheckDto),
  };
}

export function toDaySummaryDto(summary: DaySummary): DaySummaryDto {
  return { ...summary };
}

export function toGenerationDto(summary: GenerationSummary): GenerationDto {
  return { ...summary };
}

export function toExpansionResultDto(expansion: Expansion): ExpansionResultDto {
  return {
    operation: toOperationDto(expansion.operation),
    stage: expansion.state.stage,
    shopId: expansion.shop.id,
    shopName: expansion.shop.name,
  };
}

export function toFeedEntryDto(entry: FeedEntry): FeedEntryDto {
  return { ...entry };
}

export function toReconciliationDto(report: ReconciliationReport): ReconciliationDto {
  return {
    ...report,
    rows: report.rows.map((row) => ({ ...row })),
    mismatches: report.mismatches.map((row) => ({ ...row })),
  };
}

export function toAdaptationDto(view: AdaptationView): AdaptationDto {
  return {
    shopId: view.shopId,
    alpha: adaptationConfig.alpha,
    minFactor: adaptationConfig.minFactor,
    maxFactor: adaptationConfig.maxFactor,
    demand: view.demand.map(({ param, recent }) => ({
      productId: param.productId,
      name: getProduct(param.productId).name,
      base: param.base,
      demand: param.demand,
      observations: param.observations,
      updatedDay: param.updatedDay,
      recent: recent.map((entry) => ({
        day: entry.day,
        observed: Number(entry.observed),
        before: Number(entry.demandBefore),
        after: Number(entry.demandAfter),
      })),
    })),
    forecastRules: view.forecastRules.map((item) => ({
      ruleId: item.rule.id,
      productId: item.rule.productId,
      productName: getProduct(item.rule.productId).name,
      coverDays: item.rule.coverDays,
      base: item.base,
      demand: item.demand,
      baseTarget: item.baseTarget,
      target: item.target,
    })),
    lastResetDay: view.lastReset?.day ?? null,
  };
}

export function toSuggestionDto(shopId: number, items: readonly PurchaseItem[]): SuggestionDto {
  return { shopId, items: items.map((item) => ({ ...item })) };
}
