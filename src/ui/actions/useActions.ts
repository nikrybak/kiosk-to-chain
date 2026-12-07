"use client";

import { useMemo } from "react";

import type {
  DaySummaryDto,
  ExpansionResultDto,
  GenerationDto,
  OperationDto,
  PurchaseResultDto,
  RuleCheckDto,
  SaleResultDto,
  SuggestionDto,
} from "~/modules/api";
import { api, queryString } from "~/ui/api";
import { beforeAfter, money, operationChanges, signedMoney, units } from "~/ui/format";
import { useGame, type ActionReport, type NewSceneEvent } from "~/ui/game";

export type OrderLine = { readonly productId: string; readonly qty: number };

function ruleEvents(shopId: number, rules: readonly RuleCheckDto[]): readonly NewSceneEvent[] {
  return rules
    .filter((check) => check.status === "fired")
    .map((check) => ({
      kind: "rule" as const,
      shopId,
      label: `Автозаказ: +${units(check.operation?.units ?? 0)}`,
    }));
}

function ruleLines(rules: readonly RuleCheckDto[]): readonly string[] {
  return rules
    .filter((check) => check.status === "fired")
    .map(
      (check) =>
        `Сработало правило №${String(check.ruleId)}: заказано ${units(check.operation?.units ?? 0)} на ${money(-(check.operation?.amount ?? 0))}`,
    );
}

function saleReport(shopId: number, result: SaleResultDto): ActionReport {
  const { operation } = result;
  if (operation === null) {
    return {
      toast: {
        tone: "warn",
        title: "Покупатель ушёл без покупки",
        lines: [
          result.productId === null
            ? "Покупателю нечего было выбрать: полки пустые"
            : `Хотел ${units(result.wanted)}, а на складе пусто. Деньги и остатки не изменились`,
        ],
      },
      scene: [{ kind: "lost", shopId, label: "Нет товара" }],
    };
  }
  const lost = result.lost > 0 ? [`Не хватило ${units(result.lost)}: это потерянный спрос`] : [];
  return {
    toast: {
      tone: "gain",
      title: `Продажа на ${money(operation.amount)}`,
      lines: [...operationChanges(operation), ...lost, ...ruleLines(result.rules)],
    },
    scene: [
      { kind: "sale", shopId, label: signedMoney(operation.amount) },
      ...ruleEvents(shopId, result.rules),
    ],
  };
}

function purchaseReport(shopId: number, operation: OperationDto, partial: boolean): ActionReport {
  return {
    toast: {
      tone: "info",
      title: partial ? "Поставка принята частично" : "Поставка принята",
      lines: operationChanges(operation),
    },
    scene: [
      { kind: "purchase", shopId, label: `+${units(operation.units)}` },
      { kind: "spend", shopId, label: signedMoney(operation.amount) },
    ],
  };
}

function dayLines(summary: DaySummaryDto | GenerationDto): readonly string[] {
  return [
    `Покупателей ${String(summary.customers)}, продано ${units(summary.unitsSold)}, потеряно ${units(summary.unitsLost)}`,
    `Выручка ${money(summary.revenue)}, результат ${signedMoney(summary.result)}`,
    `Автозаказов ${String(summary.rulesFired)}, пропусков правил ${String(summary.rulesSkipped)}`,
  ];
}

export function useActions() {
  const { run, shop, game } = useGame();
  const shopId = shop.id;

  return useMemo(
    () => ({
      suggest: () => api.get<SuggestionDto>(`/purchases${queryString({ shopId })}`),
      buy: (items: readonly OrderLine[]) =>
        run(
          () => api.post<PurchaseResultDto>("/purchases", { shopId, items }),
          (result) => purchaseReport(shopId, result.operation, result.partial),
        ),
      serve: () =>
        run(
          () => api.post<SaleResultDto>("/sales", { shopId }),
          (result) => saleReport(shopId, result),
        ),
      sell: (productId: string, qty: number) =>
        run(
          () => api.post<SaleResultDto>("/sales", { shopId, productId, qty }),
          (result) => saleReport(shopId, result),
        ),
      nextDay: () =>
        run(
          () => api.post<DaySummaryDto>("/days/next"),
          (summary) => ({
            toast: {
              tone: summary.result < 0 ? "loss" : "gain",
              title: `День ${String(summary.day)} закрыт`,
              lines: [
                ...dayLines(summary),
                ...(summary.unpaid > 0 ? [`Долг по расходам ${money(summary.unpaid)}`] : []),
              ],
            },
            scene: [{ kind: "day", shopId, label: `День ${String(summary.day + 1)}` }],
          }),
        ),
      generate: (days: number) =>
        run(
          () => api.post<GenerationDto>("/days/generate", { days }),
          (summary) => ({
            toast: {
              tone: summary.result < 0 ? "loss" : "gain",
              title: `Сыграно дней: ${String(summary.days)}, операций: ${String(summary.operations)}`,
              lines: [
                `Дни ${String(summary.fromDay)}-${String(summary.toDay)} за ${String(Math.round(summary.elapsedMs))} мс`,
                ...dayLines(summary),
                beforeAfter("Деньги", money(summary.cashBefore), money(summary.cashAfter)),
              ],
            },
            scene: [{ kind: "day", shopId, label: `+${String(summary.days)} дн.` }],
          }),
        ),
      withdraw: (amount: number) =>
        run(
          () => api.post<OperationDto>("/withdrawals", { amount }),
          (operation) => ({
            toast: {
              tone: "info",
              title: `Забрано себе ${money(-operation.amount)}`,
              lines: [
                beforeAfter(
                  "Деньги магазина",
                  money(operation.cashBefore),
                  money(operation.cashAfter),
                ),
                beforeAfter(
                  "Забрано себе за всё время",
                  money(game.network.ownerTaken),
                  money(game.network.ownerTaken - operation.amount),
                ),
                "Результат периода не изменился: это не расход магазина",
              ],
            },
            scene: [{ kind: "cash", shopId, label: signedMoney(operation.amount) }],
          }),
        ),
      expand: (kind: "stage" | "shop") =>
        run(
          () => api.post<ExpansionResultDto>("/expansion", { kind }),
          (result) => ({
            toast: {
              tone: "gain",
              title: kind === "stage" ? "Новый этап открыт" : `Открыта точка "${result.shopName}"`,
              lines: [
                beforeAfter(
                  "Деньги",
                  money(result.operation.cashBefore),
                  money(result.operation.cashAfter),
                ),
                "Новые возможности - на вкладке Развитие",
              ],
            },
            scene: [{ kind: "grow", shopId: result.shopId, label: result.shopName }],
          }),
        ),
    }),
    [run, shopId, game.network.ownerTaken],
  );
}
