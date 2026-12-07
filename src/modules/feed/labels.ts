import type { SkipReason } from "~/modules/automation";
import type { EventType } from "~/modules/events";
import type { OperationType } from "~/modules/ledger";

export const eventTypeLabels: Readonly<Record<EventType, string>> = {
  purchase_rejected: "Заказ отклонён",
  demand_lost: "Потерянный спрос",
  rule_fired: "Правило сработало",
  rule_skipped: "Правило пропущено",
  day_closed: "Итоги дня",
  stage_changed: "Новый этап",
  shop_opened: "Новая точка",
  price_changed: "Новая цена",
  adaptation_reset: "Сброс адаптации",
  expense_unpaid: "Долг по расходам",
};

export const skipReasonLabels: Readonly<Record<SkipReason, string>> = {
  no_cash: "не хватает денег на заказ, повтор на следующей проверке",
  stock_ok: "остаток уже не ниже цели",
  capacity: "цель больше вместимости склада",
};

export const expenseLabels: Readonly<Record<Extract<OperationType, "rent" | "salary">, string>> = {
  rent: "аренду",
  salary: "зарплату",
};
