import { DomainError } from "~/modules/errors";

export class UnknownProductError extends DomainError {
  constructor(productId: string) {
    super("unknown_product", `Товар "${productId}" не найден в каталоге`, "not_found");
  }
}
