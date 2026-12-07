import type {
  JournalLine,
  JournalOperation,
  StoredDailyTotals,
  StoredStock,
  StoredTotals,
} from "./types";

export interface ReconciliationRepository {
  operations(): Iterable<JournalOperation>;
  lines(): Iterable<JournalLine>;
  totals(): readonly StoredTotals[];
  dailyTotals(): readonly StoredDailyTotals[];
  stock(): readonly StoredStock[];
}
