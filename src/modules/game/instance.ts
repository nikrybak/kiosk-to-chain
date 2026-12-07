import { gameConfig } from "~/modules/config";

import { Game } from "./game";

let current: Game | null = null;

export function databasePath(): string {
  return process.env[gameConfig.databasePathVariable] ?? gameConfig.databasePath;
}

export function game(): Game {
  current ??= Game.open(databasePath());
  return current;
}

export function closeGame(): void {
  current?.close();
  current = null;
}
