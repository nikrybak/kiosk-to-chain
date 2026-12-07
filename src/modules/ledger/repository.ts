import type { Page } from "~/modules/paging";

import type { NewOperation, Operation, OperationQuery, Scope, Totals } from "./types";

export interface LedgerRepository {
  insert(operation: NewOperation): Operation;
  find(id: number): Operation | undefined;
  totals(scope: Scope): Totals | undefined;
  saveTotals(scope: Scope, totals: Totals): void;
  snapshotDay(day: number, scope: Scope): void;
  totalsAt(scope: Scope, day: number): Totals | undefined;
  page(query: OperationQuery): Page<Operation>;
}
