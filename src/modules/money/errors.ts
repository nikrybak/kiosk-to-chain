export class MoneyError extends Error {
  readonly code = "money_not_integer";

  constructor(value: number) {
    super(`Сумма должна быть целым числом копеек, получено ${value}`);
    this.name = "MoneyError";
  }
}
