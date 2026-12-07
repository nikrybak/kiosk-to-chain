import { MoneyError } from "./errors";
import type { Kopecks } from "./types";

const kopecksPerRuble = 100;

export const zero = 0 as Kopecks;

export function kopecks(value: number): Kopecks {
  if (!Number.isSafeInteger(value)) {
    throw new MoneyError(value);
  }
  return value as Kopecks;
}

export function rubles(value: number): Kopecks {
  return kopecks(value * kopecksPerRuble);
}

export function add(left: Kopecks, right: Kopecks): Kopecks {
  return kopecks(left + right);
}

export function subtract(left: Kopecks, right: Kopecks): Kopecks {
  return kopecks(left - right);
}

export function negate(value: Kopecks): Kopecks {
  return kopecks(0 - value);
}

export function multiply(price: Kopecks, quantity: number): Kopecks {
  return kopecks(price * quantity);
}

export function sum(values: readonly Kopecks[]): Kopecks {
  return values.reduce(add, zero);
}

export function divideRound(total: Kopecks, divisor: number): Kopecks {
  return kopecks(Math.round(total / divisor));
}

export function applyPercentDiscount(price: Kopecks, percent: number): Kopecks {
  return divideRound(kopecks(price * (100 - percent)), 100);
}

const rubleText = /^(\d+)(?:[.,](\d{1,2}))?$/u;

export function parseRubles(text: string): Kopecks | null {
  const match = rubleText.exec(text.trim());
  if (match === null) {
    return null;
  }
  const [, whole, fraction = ""] = match;
  const value = Number(whole) * kopecksPerRuble + Number(fraction.padEnd(2, "0"));
  return Number.isSafeInteger(value) ? kopecks(value) : null;
}

export function toRubles(value: Kopecks): number {
  return value / kopecksPerRuble;
}

export const locale = "ru-RU";

const rubleFormat = new Intl.NumberFormat(locale, {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const decimalFormat = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

export function formatDecimal(value: number): string {
  return decimalFormat.format(value).replace(/\s/gu, " ");
}

export function formatMoney(value: Kopecks): string {
  return `${rubleFormat.format(toRubles(value)).replace(/\s/gu, " ")} ₽`;
}

export function formatSignedMoney(value: Kopecks): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${formatMoney(kopecks(Math.abs(value)))}`;
}
