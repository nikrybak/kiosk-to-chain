import { automationConfig } from "~/modules/config";
import { DomainError } from "~/modules/errors";

export class RuleNotFoundError extends DomainError {
  constructor(id: number) {
    super("rule_not_found", `Правило №${id} не найдено`, "not_found");
  }
}

export class RuleLimitError extends DomainError {
  constructor(limit: number) {
    super(
      "rule_limit",
      `На этой точке уже ${limit} правил - это предел этапа. Расширьте бизнес или удалите правило`,
      "conflict",
    );
  }
}

export class InvalidRuleError extends DomainError {
  constructor(reason: string) {
    super("invalid_rule", reason, "invalid");
  }
}

export const ruleProblems = {
  threshold: `Порог должен быть целым числом от ${String(automationConfig.minThreshold)}: правило срабатывает, когда остаток ниже порога`,
  target: '"Заказать до" должно быть больше порога',
  capacity: (capacity: number) => `"Заказать до" не может быть больше склада: ${capacity} шт`,
  coverDays: `Запас по прогнозу - от 1 до ${automationConfig.maxCoverDays} дней`,
} as const;
