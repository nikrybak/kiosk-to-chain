import { DomainError } from "~/modules/errors";

import type { Condition } from "./types";

export class GameNotStartedError extends DomainError {
  constructor() {
    super("game_not_started", 'Игра ещё не началась: нажмите "Новая игра"', "conflict");
  }
}

export class ShopNotFoundError extends DomainError {
  constructor(id: number) {
    super("shop_not_found", `Точка №${id} не найдена`, "not_found");
  }
}

export class ExpansionNotReadyError extends DomainError {
  constructor(missing: readonly Condition[]) {
    super(
      "expansion_not_ready",
      `Расширяться рано, не выполнено: ${missing.map((condition) => condition.label).join(", ")}`,
      "conflict",
    );
  }
}

export class NoExpansionError extends DomainError {
  constructor() {
    super("no_expansion", "На этом этапе такого расширения нет", "conflict");
  }
}
