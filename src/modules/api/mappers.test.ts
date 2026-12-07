import { describe, expect, it } from "vitest";

import { toReconciliationDto } from "./mappers";

describe("toReconciliationDto", () => {
  it("copies rows and mismatches", () => {
    const row = {
      metric: "cash",
      scope: 0,
      unit: "money" as const,
      byTotals: 10,
      byRecords: 9,
      difference: 1,
      ok: false,
    };
    expect(
      toReconciliationDto({
        ok: false,
        operations: 1,
        lines: 0,
        days: 1,
        rows: [row],
        mismatches: [row],
      }),
    ).toEqual({ ok: false, operations: 1, lines: 0, days: 1, rows: [row], mismatches: [row] });
  });
});
