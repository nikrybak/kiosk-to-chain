import { targetModes, type RuleInput } from "~/modules/automation";
import { listProducts } from "~/modules/catalog";
import { accountingConfig, automationConfig, gameConfig, uiConfig } from "~/modules/config";
import { eventTypes } from "~/modules/events";
import { game } from "~/modules/game";
import { stockFilters } from "~/modules/inventory";
import { networkScope, operationSources, operationTypes } from "~/modules/ledger";
import { kopecks } from "~/modules/money";
import type { PageRequest } from "~/modules/paging";

import type { GameDto } from "./dto";
import { choice, flag, integer, list, optional, Query, readFields, type Fields } from "./input";
import {
  stageTerms,
  toAdaptationDto,
  toCustomerResultDto,
  toDaySummaryDto,
  toExpansionResultDto,
  toFeedEntryDto,
  toGameDto,
  toGenerationDto,
  toOperationDto,
  toPageDto,
  toProductDto,
  toPurchaseResultDto,
  toReconciliationDto,
  toReportDto,
  toRuleDto,
  toSaleResultDto,
  toSuggestionDto,
} from "./mappers";
import { httpStatus, respond } from "./respond";

type RouteContext = { readonly params: Promise<Readonly<Record<string, string>>> };

const anyId = Number.MAX_SAFE_INTEGER;
const productIds = listProducts().map((product) => product.id);
const expansionKinds = ["stage", "shop"] as const;

const labels = {
  shop: "Точка",
  product: "Товар",
  qty: "Количество",
  items: "Строки заказа",
  days: "Дней",
  amount: "Сумма",
  kind: "Вид расширения",
  price: "Цена",
  limit: "Размер страницы",
  search: "Поиск",
  filter: "Фильтр",
  type: "Тип операции",
  source: "Источник",
  dayFrom: "С дня",
  dayTo: "По день",
  scope: "Точка или сеть",
  operation: "Операция",
  rule: "Правило",
  threshold: "Порог",
  targetMode: "Режим цели",
  target: "Заказать до",
  coverDays: "Запас дней",
  enabled: "Включено",
  event: "Тип события",
  seed: "Seed",
} as const;

function pageRequest(query: Query): PageRequest {
  return {
    cursor: query.cursor(),
    limit: query.integer("limit", labels.limit, 1, uiConfig.maxPageSize, uiConfig.pageSize),
  };
}

function shopId(value: unknown): number {
  return integer(value, labels.shop, 1, anyId);
}

function productId(value: unknown): string {
  return choice(value, labels.product, productIds);
}

function rulePatch(fields: Fields): Partial<Omit<RuleInput, "shopId">> {
  const patch = {
    productId: optional(fields.productId, productId),
    threshold: optional(fields.threshold, (value) =>
      integer(
        value,
        labels.threshold,
        automationConfig.minThreshold,
        accountingConfig.maxUnitsPerLine,
      ),
    ),
    targetMode: optional(fields.targetMode, (value) =>
      choice(value, labels.targetMode, targetModes),
    ),
    target: optional(fields.target, (value) =>
      integer(value, labels.target, 1, accountingConfig.maxUnitsPerLine),
    ),
    coverDays: optional(fields.coverDays, (value) =>
      integer(value, labels.coverDays, 1, automationConfig.maxCoverDays),
    ),
    enabled: optional(fields.enabled, (value) => flag(value, labels.enabled)),
  };
  return Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
}

export function loadGame(): GameDto {
  return toGameDto(game().view());
}

export const gameRoute = {
  GET: () => respond(() => toGameDto(game().view())),
  DELETE: (request: Request) =>
    respond(() =>
      toGameDto(
        game().newGame(
          new Query(request).integer("seed", labels.seed, 1, anyId, gameConfig.defaultSeed),
        ),
      ),
    ),
};

export const purchasesRoute = {
  GET: (request: Request) =>
    respond(() => {
      const shop = new Query(request).integer(
        "shopId",
        labels.shop,
        1,
        anyId,
        gameConfig.headShopId,
      );
      return toSuggestionDto(shop, game().suggestPurchase(shop));
    }),
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      const items = list(fields.items, labels.items, accountingConfig.maxLinesPerOperation).map(
        (item) => ({
          productId: productId(item.productId),
          qty: integer(item.qty, labels.qty, 1, accountingConfig.maxUnitsPerLine),
        }),
      );
      return toPurchaseResultDto(game().purchase({ shopId: shopId(fields.shopId), items }));
    }, httpStatus.created),
};

export const salesRoute = {
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      const shop = shopId(fields.shopId);
      return fields.productId === undefined
        ? toCustomerResultDto(game().serveCustomer(shop))
        : toSaleResultDto(
            game().sell(
              shop,
              productId(fields.productId),
              integer(fields.qty, labels.qty, 1, accountingConfig.maxUnitsPerLine),
            ),
          );
    }, httpStatus.created),
};

export const nextDayRoute = {
  POST: () => respond(() => toDaySummaryDto(game().nextDay())),
};

export const generateRoute = {
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      return toGenerationDto(
        game().generate(integer(fields.days, labels.days, 1, gameConfig.maxGenerateDays)),
      );
    }),
};

export const withdrawalsRoute = {
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      return toOperationDto(
        game().withdraw(kopecks(integer(fields.amount, labels.amount, 1, anyId))),
      );
    }, httpStatus.created),
};

export const expansionRoute = {
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      const kind = choice(fields.kind, labels.kind, expansionKinds);
      return toExpansionResultDto(kind === "stage" ? game().advance() : game().openShop());
    }, httpStatus.created),
};

export const productsRoute = {
  GET: (request: Request) =>
    respond(() => {
      const query = new Query(request);
      const terms = stageTerms(game().view().stage);
      const page = game().products({
        ...pageRequest(query),
        shopId: query.optionalInteger("shopId", labels.shop, 1, anyId),
        search: query.text("search", labels.search, uiConfig.maxSearchLength),
        filter: query.choice("filter", labels.filter, stockFilters, "all"),
        lowThreshold: automationConfig.defaultThreshold,
      });
      return toPageDto(page, (item) => toProductDto(item, terms));
    }),
  PATCH: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      const item = game().setPrice({
        shopId: shopId(fields.shopId),
        productId: productId(fields.productId),
        price: kopecks(
          integer(
            fields.price,
            labels.price,
            accountingConfig.minUnitPrice,
            accountingConfig.maxUnitPrice,
          ),
        ),
      });
      return toProductDto(item, stageTerms(game().view().stage));
    }),
};

export const operationsRoute = {
  GET: (request: Request) =>
    respond(() => {
      const query = new Query(request);
      const page = game().operations({
        ...pageRequest(query),
        shopId: query.optionalInteger("shopId", labels.shop, 1, anyId),
        types: query.choices("type", labels.type, operationTypes),
        sources: query.choices("source", labels.source, operationSources),
        dayFrom: query.optionalInteger("dayFrom", labels.dayFrom, 0, anyId),
        dayTo: query.optionalInteger("dayTo", labels.dayTo, 0, anyId),
        search: query.text("search", labels.search, uiConfig.maxSearchLength),
      });
      return toPageDto(page, toOperationDto);
    }),
};

export const operationRoute = {
  GET: (_request: Request, context: RouteContext) =>
    respond(async () => {
      const { id } = await context.params;
      return toOperationDto(game().operation(integer(Number(id), labels.operation, 1, anyId)));
    }),
};

export const reportsRoute = {
  GET: (request: Request) =>
    respond(() => {
      const query = new Query(request);
      const day = game().view().state.day;
      return toReportDto(
        game().report(
          query.integer("scope", labels.scope, networkScope, anyId, networkScope),
          query.integer("from", labels.dayFrom, gameConfig.firstDay, anyId, gameConfig.firstDay),
          query.integer("to", labels.dayTo, gameConfig.firstDay, anyId, day),
        ),
      );
    }),
};

export const dailyReportsRoute = {
  GET: (request: Request) =>
    respond(() => {
      const query = new Query(request);
      const day = game().view().state.day;
      const to = query.integer("to", labels.dayTo, gameConfig.firstDay, anyId, day);
      const earliest = Math.max(gameConfig.firstDay, to - gameConfig.maxChartDays + 1);
      const from = query.integer("from", labels.dayFrom, gameConfig.firstDay, to, earliest);
      return game()
        .dailyReports(
          query.integer("scope", labels.scope, networkScope, anyId, networkScope),
          Math.max(earliest, from),
          to,
        )
        .map(toReportDto);
    }),
};

export const reconciliationRoute = {
  POST: () => respond(() => toReconciliationDto(game().reconcile())),
};

export const rulesRoute = {
  GET: (request: Request) =>
    respond(() =>
      game()
        .rules(new Query(request).optionalInteger("shopId", labels.shop, 1, anyId))
        .map(toRuleDto),
    ),
  POST: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      const patch = rulePatch(fields);
      return toRuleDto(
        game().createRule({
          shopId: shopId(fields.shopId),
          productId: productId(fields.productId),
          threshold: patch.threshold ?? automationConfig.defaultThreshold,
          targetMode: patch.targetMode ?? "fixed",
          target: patch.target ?? automationConfig.defaultTarget,
          coverDays: patch.coverDays ?? automationConfig.defaultCoverDays,
          enabled: patch.enabled ?? true,
        }),
      );
    }, httpStatus.created),
  PATCH: (request: Request) =>
    respond(async () => {
      const fields = await readFields(request);
      return toRuleDto(
        game().updateRule(integer(fields.id, labels.rule, 1, anyId), rulePatch(fields)),
      );
    }),
  DELETE: (request: Request) =>
    respond(() => {
      const id = new Query(request).requiredInteger("id", labels.rule, 1, anyId);
      game().removeRule(id);
      return { id };
    }),
};

export const eventsRoute = {
  GET: (request: Request) =>
    respond(() => {
      const query = new Query(request);
      const page = game().feed({
        ...pageRequest(query),
        types: query.choices("type", labels.event, eventTypes),
      });
      return toPageDto(page, toFeedEntryDto);
    }),
};

export const adaptationRoute = {
  GET: (request: Request) =>
    respond(() =>
      toAdaptationDto(
        game().adaptation(
          new Query(request).integer("shopId", labels.shop, 1, anyId, gameConfig.headShopId),
        ),
      ),
    ),
  DELETE: () => respond(() => ({ params: game().resetAdaptation() })),
};
