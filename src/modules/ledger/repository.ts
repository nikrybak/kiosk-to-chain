import type { Kopecks } from "~/modules/money";
import type { Page } from "~/modules/paging";

import type { NewOperation, Operation, OperationQuery, Scope, ScopePair, Totals } from "./types";

export interface LedgerRepository {
  insert(operation: NewOperation): Operation;
  find(id: number): Operation | undefined;
  totals(scope: Scope): Totals | undefined;
  cash(): Kopecks;
  saveTotals(scope: Scope, totals: Totals): void;
  accumulate(scopes: ScopePair, delta: Totals): void;
  snapshotDay(day: number, scopes: ScopePair): void;
  totalsAt(scope: Scope, day: number): Totals | undefined;
  page(query: OperationQuery): Page<Operation>;
}
