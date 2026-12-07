import { totalFields, totalsFromValues, type Totals } from "~/modules/ledger";

import type { Row } from "./database";
import { int } from "./rows";

export function toColumn(field: string): string {
  return field.replace(/[A-Z]/gu, (letter) => `_${letter.toLowerCase()}`);
}

export const totalColumns = totalFields.map(toColumn).join(", ");

export function toTotals(row: Row): Totals {
  return totalsFromValues((field) => int(row, toColumn(field)));
}
