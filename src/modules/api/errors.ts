import { DomainError } from "~/modules/errors";

export class InputError extends DomainError {
  constructor(message: string) {
    super("invalid_input", message, "invalid");
  }
}

export const inputProblems = {
  json: "Тело запроса должно быть JSON-объектом",
  integer: (label: string, min: number, max: number) =>
    `Поле "${label}" должно быть целым числом от ${String(min)} до ${String(max)}`,
  text: (label: string, max: number) =>
    `Поле "${label}" должно быть строкой не длиннее ${String(max)} символов`,
  choice: (label: string, values: readonly string[]) =>
    `Поле "${label}" должно быть одним из: ${values.join(", ")}`,
  flag: (label: string) => `Поле "${label}" должно быть true или false`,
  list: (label: string, max: number) =>
    `Поле "${label}" должно быть списком от 1 до ${String(max)} элементов`,
  item: (label: string) => `Элемент списка "${label}" должен быть объектом`,
} as const;
