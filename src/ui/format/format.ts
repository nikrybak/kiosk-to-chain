import type { OperationDto } from "~/modules/api";
import { formatDecimal, formatMoney, formatSignedMoney, kopecks, toRubles } from "~/modules/money";

export const kopeckStep = toRubles(kopecks(1));

export function money(value: number): string {
  return formatMoney(kopecks(value));
}

export function signedMoney(value: number): string {
  return formatSignedMoney(kopecks(value));
}

export function decimal(value: number): string {
  return formatDecimal(value);
}

export function units(value: number): string {
  return `${formatDecimal(value)} шт`;
}

export function signTone(value: number): "gain" | "loss" | "flat" {
  return value > 0 ? "gain" : value < 0 ? "loss" : "flat";
}

export function beforeAfter(label: string, before: string, after: string): string {
  return `${label}: было ${before}, стало ${after}`;
}

export function operationChanges(operation: OperationDto): readonly string[] {
  return [
    beforeAfter("Деньги", money(operation.cashBefore), money(operation.cashAfter)),
    ...operation.lines.map((line) =>
      beforeAfter(line.name, units(line.stockBefore), units(line.stockAfter)),
    ),
  ];
}
