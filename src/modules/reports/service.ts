import type { LedgerService, Scope } from "~/modules/ledger";

import { InvalidPeriodError } from "./errors";
import { buildReport } from "./report";
import type { PeriodReport } from "./types";

export class ReportService {
  constructor(private readonly ledger: LedgerService) {}

  period(scope: Scope, from: number, to: number): PeriodReport {
    if (!Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 1 || from > to) {
      throw new InvalidPeriodError();
    }
    return buildReport(
      scope,
      from,
      to,
      this.ledger.totalsAt(scope, from - 1),
      this.ledger.totalsAt(scope, to),
    );
  }
}
