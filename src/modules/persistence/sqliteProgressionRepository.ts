import type { StageId } from "~/modules/config";
import type { ShopId } from "~/modules/inventory";
import { kopecks } from "~/modules/money";
import type { GameState, ProgressionRepository, Shop } from "~/modules/progression";

import type { Database, Row } from "./database";
import { int, text } from "./rows";

function toShop(row: Row): Shop {
  return {
    id: int(row, "id"),
    name: text(row, "name"),
    openedDay: int(row, "opened_day"),
    customersPlanned: int(row, "customers_planned"),
    customersServed: int(row, "customers_served"),
    rentDebt: kopecks(int(row, "rent_debt")),
    salaryDebt: kopecks(int(row, "salary_debt")),
  };
}

export class SqliteProgressionRepository implements ProgressionRepository {
  constructor(private readonly database: Database) {}

  load(): GameState | undefined {
    const row = this.database.get("SELECT * FROM game WHERE id = 1");
    return row === undefined
      ? undefined
      : {
          seed: int(row, "seed"),
          day: int(row, "day"),
          stage: text(row, "stage") as StageId,
          stageSinceDay: int(row, "stage_since_day"),
          startingCash: kopecks(int(row, "starting_cash")),
        };
  }

  save(state: GameState): void {
    this.database.run(
      `INSERT INTO game (id, seed, day, stage, stage_since_day, starting_cash) VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET seed = excluded.seed, day = excluded.day, stage = excluded.stage,
         stage_since_day = excluded.stage_since_day, starting_cash = excluded.starting_cash`,
      state.seed,
      state.day,
      state.stage,
      state.stageSinceDay,
      state.startingCash,
    );
  }

  shops(): readonly Shop[] {
    return this.database.all("SELECT * FROM shops ORDER BY id").map(toShop);
  }

  findShop(id: ShopId): Shop | undefined {
    const row = this.database.get("SELECT * FROM shops WHERE id = ?", id);
    return row === undefined ? undefined : toShop(row);
  }

  saveShop(shop: Shop): void {
    this.database.run(
      `INSERT INTO shops (id, name, opened_day, customers_planned, customers_served, rent_debt, salary_debt)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, customers_planned = excluded.customers_planned,
         customers_served = excluded.customers_served, rent_debt = excluded.rent_debt,
         salary_debt = excluded.salary_debt`,
      shop.id,
      shop.name,
      shop.openedDay,
      shop.customersPlanned,
      shop.customersServed,
      shop.rentDebt,
      shop.salaryDebt,
    );
  }
}
