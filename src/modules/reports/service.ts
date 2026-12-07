import type { LedgerService, Scope } from "~/modules/ledger";

import { InvalidPeriodError } from "./errors";
import { buildReport } from "./report";
import type { PeriodReport } from "./types";

function checkPeriod(from: number, to: number): void {
  if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 1 || from > to) {
    throw new InvalidPeriodError();
  }
}

export class ReportService {
  constructor(private readonly ledger: LedgerService) {}

  period(scope: Scope, from: number, to: number): PeriodReport {
    checkPeriod(from, to);
    return buildReport(
      scope,
      from,
      to,
      this.ledger.totalsAt(scope, from - 1),
      this.ledger.totalsAt(scope, to),
    );
  }

  daily(scope: Scope, from: number, to: number): readonly PeriodReport[] {
    checkPeriod(from, to);
    const days = Array.from({ length: to - from + 1 }, (_, index) => from + index);
    let before = this.ledger.totalsAt(scope, from - 1);
    return days.map((day) => {
      const after = this.ledger.totalsAt(scope, day);
      const report = buildReport(scope, day, day, before, after);
      before = after;
      return report;
    });
  }
}
