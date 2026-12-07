import { DomainError } from "~/modules/errors";
import { locale } from "~/modules/money";

import type { Page } from "./types";

const separator = ".";

export function encodeCursor(parts: readonly number[]): string {
  return parts.join(separator);
}

export function decodeCursor(cursor: string, size: number): readonly number[] {
  const parts = cursor.split(separator).map(Number);
  if (parts.length !== size || parts.some((part) => !Number.isSafeInteger(part))) {
    throw new DomainError(
      "bad_cursor",
      "Не удалось продолжить список: обновите страницу",
      "invalid",
    );
  }
  return parts;
}

export function toPage<T>(
  rows: readonly T[],
  limit: number,
  cursorOf: (row: T) => readonly number[],
): Page<T> {
  const items = rows.slice(0, limit);
  const last = items.at(-1);
  const hasMore = rows.length > limit && last !== undefined;
  return { items, nextCursor: hasMore ? encodeCursor(cursorOf(last)) : null };
}

export function mapPage<T, R>(page: Page<T>, map: (item: T) => R): Page<R> {
  return { items: page.items.map(map), nextCursor: page.nextCursor };
}

export function searchPattern(search: string): string {
  const escaped = search.trim().toLocaleLowerCase(locale).replace(/[!%_]/gu, "!$&");
  return `%${escaped}%`;
}

export function searchKey(text: string): string {
  return text.toLocaleLowerCase(locale);
}
