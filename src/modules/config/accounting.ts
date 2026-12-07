import { rubles } from "~/modules/money";

export const accountingConfig = {
  partialWhenShort: false,
  maxLinesPerOperation: 20,
  maxUnitsPerLine: 10_000,
  minUnitPrice: rubles(1),
  maxUnitPrice: rubles(100_000),
} as const;
