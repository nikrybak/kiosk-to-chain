import {
  networkScope,
  totalFields,
  type LedgerRepository,
  type NewOperation,
  type Operation,
  type OperationLine,
  type OperationQuery,
  type OperationSource,
  type OperationType,
  type Scope,
  type ScopePair,
  type Totals,
} from "~/modules/ledger";
import { kopecks, zero, type Kopecks } from "~/modules/money";
import { decodeCursor, searchPattern, toPage, type Page } from "~/modules/paging";

import type { Database, Row } from "./database";
import { int, optionalInt, text } from "./rows";
import { toColumn, totalColumns, toTotals } from "./totalsColumns";

const totalPlaceholders = totalFields.map(() => "?").join(", ");
const totalUpdates = totalFields.map((field) => `${toColumn(field)} = excluded.${toColumn(field)}`);

const saveTotalsSql = `INSERT INTO totals (scope, ${totalColumns}) VALUES (?, ${totalPlaceholders})
  ON CONFLICT (scope) DO UPDATE SET ${totalUpdates.join(", ")}`;

const accumulateSql = `UPDATE totals SET ${totalFields
  .map((field) => `${toColumn(field)} = ${toColumn(field)} + ?`)
  .join(", ")} WHERE scope IN (?, ?)`;

const snapshotSql = `INSERT OR REPLACE INTO daily_totals (day, scope, ${totalColumns})
  SELECT ?, scope, ${totalColumns} FROM totals WHERE scope IN (?, ?)`;

const totalsSql = `SELECT ${totalColumns} FROM totals WHERE scope = ?`;

const totalsAtSql = `SELECT ${totalColumns} FROM daily_totals
  WHERE scope = ? AND day <= ? ORDER BY day DESC LIMIT 1`;

const cashSql = `SELECT cash FROM totals WHERE scope = ${networkScope}`;

function toLine(row: Row): OperationLine {
  return {
    productId: text(row, "product_id"),
    qty: int(row, "qty"),
    unitPrice: kopecks(int(row, "unit_price")),
    unitCost: kopecks(int(row, "unit_cost")),
    stockBefore: int(row, "stock_before"),
    stockAfter: int(row, "stock_after"),
  };
}

function toOperation(row: Row, lines: readonly OperationLine[]): Operation {
  return {
    id: int(row, "id"),
    day: int(row, "day"),
    shopId: int(row, "shop_id"),
    type: text(row, "type") as OperationType,
    source: text(row, "source") as OperationSource,
    ruleId: optionalInt(row, "rule_id"),
    amount: kopecks(int(row, "amount")),
    cost: kopecks(int(row, "cost")),
    units: int(row, "units"),
    cashBefore: kopecks(int(row, "cash_before")),
    cashAfter: kopecks(int(row, "cash_after")),
    lines,
  };
}

const lineColumns =
  "operation_id, product_id, qty, unit_price, unit_cost, stock_before, stock_after";

export class SqliteLedgerRepository implements LedgerRepository {
  constructor(private readonly database: Database) {}

  insert(operation: NewOperation): Operation {
    const id = this.database.run(
      `INSERT INTO operations (day, shop_id, type, source, rule_id, amount, cost, units, cash_before, cash_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      operation.day,
      operation.shopId,
      operation.type,
      operation.source,
      operation.ruleId,
      operation.amount,
      operation.cost,
      operation.units,
      operation.cashBefore,
      operation.cashAfter,
    );
    for (const line of operation.lines) {
      this.database.run(
        `INSERT INTO operation_lines (${lineColumns}) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        id,
        line.productId,
        line.qty,
        line.unitPrice,
        line.unitCost,
        line.stockBefore,
        line.stockAfter,
      );
    }
    return { ...operation, id };
  }

  find(id: number): Operation | undefined {
    const row = this.database.get("SELECT * FROM operations WHERE id = ?", id);
    return row === undefined ? undefined : toOperation(row, this.linesOf([id]).get(id) ?? []);
  }

  totals(scope: Scope): Totals | undefined {
    const row = this.database.get(totalsSql, scope);
    return row === undefined ? undefined : toTotals(row);
  }

  saveTotals(scope: Scope, totals: Totals): void {
    this.database.run(saveTotalsSql, scope, ...totalFields.map((field) => totals[field]));
  }

  accumulate(scopes: ScopePair, delta: Totals): void {
    this.database.run(accumulateSql, ...totalFields.map((field) => delta[field]), ...scopes);
  }

  snapshotDay(day: number, scopes: ScopePair): void {
    this.database.run(snapshotSql, day, ...scopes);
  }

  cash(): Kopecks {
    const row = this.database.get(cashSql);
    return row === undefined ? zero : kopecks(int(row, "cash"));
  }

  totalsAt(scope: Scope, day: number): Totals | undefined {
    const row = this.database.get(totalsAtSql, scope, day);
    return row === undefined ? undefined : toTotals(row);
  }

  page(query: OperationQuery): Page<Operation> {
    const [beforeId] =
      query.cursor === null ? [Number.MAX_SAFE_INTEGER] : decodeCursor(query.cursor, 1);
    const search = query.search.trim();
    const rows = this.database.all(
      `SELECT * FROM operations
       WHERE id < ?
         AND (? IS NULL OR shop_id = ?)
         AND (json_array_length(?) = 0 OR type IN (SELECT value FROM json_each(?)))
         AND (json_array_length(?) = 0 OR source IN (SELECT value FROM json_each(?)))
         AND (? IS NULL OR day >= ?)
         AND (? IS NULL OR day <= ?)
         AND (? = '' OR id IN (
           SELECT operation_id FROM operation_lines WHERE product_id IN (
             SELECT id FROM products WHERE search_key LIKE ? ESCAPE '!')))
       ORDER BY id DESC
       LIMIT ?`,
      beforeId,
      query.shopId,
      query.shopId,
      JSON.stringify(query.types),
      JSON.stringify(query.types),
      JSON.stringify(query.sources),
      JSON.stringify(query.sources),
      query.dayFrom,
      query.dayFrom,
      query.dayTo,
      query.dayTo,
      search,
      searchPattern(search),
      query.limit + 1,
    );
    const page = toPage(rows, query.limit, (row) => [int(row, "id")]);
    const lines = this.linesOf(page.items.map((row) => int(row, "id")));
    return {
      items: page.items.map((row) => toOperation(row, lines.get(int(row, "id")) ?? [])),
      nextCursor: page.nextCursor,
    };
  }

  private linesOf(ids: readonly number[]): Map<number, OperationLine[]> {
    const grouped = new Map<number, OperationLine[]>();
    const rows = this.database.all(
      `SELECT ${lineColumns} FROM operation_lines
       WHERE operation_id IN (SELECT value FROM json_each(?)) ORDER BY id`,
      JSON.stringify(ids),
    );
    for (const row of rows) {
      const id = int(row, "operation_id");
      grouped.set(id, [...(grouped.get(id) ?? []), toLine(row)]);
    }
    return grouped;
  }
}
