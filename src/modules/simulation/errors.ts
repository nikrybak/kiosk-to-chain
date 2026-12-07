import { gameConfig } from "~/modules/config";
import { DomainError } from "~/modules/errors";

export class NoCustomersError extends DomainError {
  constructor() {
    super(
      "no_customers",
      'Покупатели на сегодня закончились: нажмите "Следующий день"',
      "conflict",
    );
  }
}

export class InvalidDaysError extends DomainError {
  constructor() {
    super(
      "invalid_days",
      `Можно сгенерировать от 1 до ${gameConfig.maxGenerateDays} дней`,
      "invalid",
    );
  }
}
