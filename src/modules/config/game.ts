import { rubles } from "~/modules/money";

export const gameConfig = {
  title: "От ларька до торговой сети",
  defaultSeed: 20_261_207,
  startingCash: rubles(5_000),
  firstDay: 1,
  headShopId: 1,
  daysPerWeek: 7,
  maxGenerateDays: 90,
  maxChartDays: 60,
  databasePath: "data/game.sqlite",
  databasePathVariable: "GAME_DB_PATH",
} as const;
