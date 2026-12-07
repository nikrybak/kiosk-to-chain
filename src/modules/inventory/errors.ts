import { accountingConfig } from "~/modules/config";
import { DomainError } from "~/modules/errors";
import { formatMoney } from "~/modules/money";

export class NotStockedError extends DomainError {
  constructor(productName: string) {
    super("not_stocked", `"${productName}" ещё не продаётся в этой точке`, "conflict");
  }
}

export class OutOfStockError extends DomainError {
  constructor(productName: string, wanted: number, available: number) {
    super(
      "out_of_stock",
      available === 0
        ? `Нельзя продать "${productName}": на складе 0 шт. Сначала примите поставку`
        : `Нельзя продать ${wanted} шт "${productName}": на складе только ${available} шт`,
      "conflict",
    );
  }
}

export class CapacityError extends DomainError {
  constructor(productName: string, capacity: number, free: number) {
    super(
      "capacity",
      `Склад для "${productName}" вмещает ${capacity} шт, свободно ${free} шт. Уменьшите партию`,
      "conflict",
    );
  }
}

export class InvalidQuantityError extends DomainError {
  constructor() {
    super("invalid_quantity", "Количество должно быть целым числом больше нуля", "invalid");
  }
}

export class InvalidPriceError extends DomainError {
  constructor() {
    super(
      "invalid_price",
      `Цена должна быть от ${formatMoney(accountingConfig.minUnitPrice)} до ${formatMoney(accountingConfig.maxUnitPrice)}`,
      "invalid",
    );
  }
}
