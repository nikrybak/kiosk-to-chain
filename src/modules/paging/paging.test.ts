import { describe, expect, it } from "vitest";

import { decodeCursor, encodeCursor, mapPage, searchKey, searchPattern, toPage } from ".";

describe("paging", () => {
  it("round-trips a keyset cursor", () => {
    expect(encodeCursor([3, 120])).toBe("3.120");
    expect(decodeCursor("3.120", 2)).toEqual([3, 120]);
  });

  it("rejects a broken cursor with a player message", () => {
    expect(() => decodeCursor("x", 1)).toThrow("обновите страницу");
    expect(() => decodeCursor("1.2", 1)).toThrow("обновите страницу");
  });

  it("cuts one extra row into the next cursor", () => {
    const rows = [{ id: 5 }, { id: 4 }, { id: 3 }];
    expect(toPage(rows, 2, (row) => [row.id])).toEqual({
      items: [{ id: 5 }, { id: 4 }],
      nextCursor: "4",
    });
    expect(toPage(rows, 3, (row) => [row.id]).nextCursor).toBeNull();
    expect(toPage([], 3, () => [0])).toEqual({ items: [], nextCursor: null });
    expect(mapPage({ items: [1, 2], nextCursor: "2" }, (value) => value * 10)).toEqual({
      items: [10, 20],
      nextCursor: "2",
    });
  });

  it("builds case-insensitive search patterns with escaped wildcards", () => {
    expect(searchPattern("  Вода ")).toBe("%вода%");
    expect(searchPattern("50%_x!")).toBe("%50!%!_x!!%");
    expect(searchKey("Молоко 1 Л")).toBe("молоко 1 л");
  });
});
