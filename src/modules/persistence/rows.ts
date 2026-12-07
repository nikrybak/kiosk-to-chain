import type { Row } from "./database";

export function int(row: Row, column: string): number {
  return Number(row[column]);
}

export function real(row: Row, column: string): number {
  return Number(row[column]);
}

export function text(row: Row, column: string): string {
  return String(row[column]);
}

export function optionalInt(row: Row, column: string): number | null {
  const value = row[column];
  return value === null ? null : Number(value);
}

export function optionalReal(row: Row, column: string): number | null {
  return row[column] === null ? null : real(row, column);
}

export function optionalText(row: Row, column: string): string | null {
  const value = row[column];
  return value === null ? null : text(row, column);
}

export function bool(row: Row, column: string): boolean {
  return Number(row[column]) === 1;
}
