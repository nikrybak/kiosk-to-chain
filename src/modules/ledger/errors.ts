import { DomainError } from "~/modules/errors";
import { formatMoney, type Kopecks } from "~/modules/money";

export class NotEnoughCashError extends DomainError {
  constructor(
    readonly need: Kopecks,
    readonly have: Kopecks,
  ) {
    super(
      "not_enough_cash",
      `Не хватает денег: нужно ${formatMoney(need)}, в кассе ${formatMoney(have)}. Уменьшите партию, продайте остатки или не забирайте деньги себе`,
      "conflict",
    );
  }
}

export class EmptyOperationError extends DomainError {
  constructor() {
    super("empty_operation", "В операции нет ни одной строки товара", "invalid");
  }
}

export class TooManyLinesError extends DomainError {
  constructor(limit: number) {
    super("too_many_lines", `В одной операции не больше ${limit} строк`, "invalid");
  }
}

export class InvalidAmountError extends DomainError {
  constructor() {
    super("invalid_amount", "Сумма должна быть больше нуля", "invalid");
  }
}

export class OperationNotFoundError extends DomainError {
  constructor(id: number) {
    super("operation_not_found", `Операция №${id} не найдена`, "not_found");
  }
}
