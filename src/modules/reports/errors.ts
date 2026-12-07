import { DomainError } from "~/modules/errors";

export class InvalidPeriodError extends DomainError {
  constructor() {
    super(
      "invalid_period",
      "Период задан неверно: первый день не может быть позже последнего",
      "invalid",
    );
  }
}
