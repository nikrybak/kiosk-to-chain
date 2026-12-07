import type { InventoryRepository, ShopId, StockItem, StockQuery } from "~/modules/inventory";
import { kopecks } from "~/modules/money";
import { decodeCursor, mapPage, searchPattern, toPage, type Page } from "~/modules/paging";

import type { Database, Row } from "./database";
import { int, text } from "./rows";

const columns =
  "sp.shop_id, sp.product_id, sp.price, sp.qty, sp.avg_cost, sp.sold_today, sp.lost_today, p.sort_order";

const findSql = `SELECT shop_id, product_id, price, qty, avg_cost, sold_today, lost_today
  FROM shop_products WHERE shop_id = ? AND product_id = ?`;

const listSql = `SELECT ${columns} FROM shop_products sp JOIN products p ON p.id = sp.product_id
  WHERE sp.shop_id = ? ORDER BY p.sort_order`;

const pageSql = `SELECT ${columns} FROM shop_products sp JOIN products p ON p.id = sp.product_id
  WHERE (sp.shop_id, p.sort_order) > (?, ?)
    AND (? IS NULL OR sp.shop_id = ?)
    AND p.search_key LIKE ? ESCAPE '!'
    AND (? = 'all' OR (? = 'out' AND sp.qty = 0) OR (? = 'low' AND sp.qty < ?))
  ORDER BY sp.shop_id, p.sort_order
  LIMIT ?`;

function toStockItem(row: Row): StockItem {
  return {
    shopId: int(row, "shop_id"),
    productId: text(row, "product_id"),
    price: kopecks(int(row, "price")),
    qty: int(row, "qty"),
    avgCost: kopecks(int(row, "avg_cost")),
    soldToday: int(row, "sold_today"),
    lostToday: int(row, "lost_today"),
  };
}

export class SqliteInventoryRepository implements InventoryRepository {
  constructor(private readonly database: Database) {}

  find(shopId: ShopId, productId: string): StockItem | undefined {
    const row = this.database.get(findSql, shopId, productId);
    return row === undefined ? undefined : toStockItem(row);
  }

  listByShop(shopId: ShopId): readonly StockItem[] {
    return this.database.all(listSql, shopId).map(toStockItem);
  }

  insert(item: StockItem): void {
    this.database.run(
      `INSERT INTO shop_products (shop_id, product_id, price, qty, avg_cost, sold_today, lost_today)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      item.shopId,
      item.productId,
      item.price,
      item.qty,
      item.avgCost,
      item.soldToday,
      item.lostToday,
    );
  }

  save(item: StockItem): void {
    this.database.run(
      `UPDATE shop_products SET price = ?, qty = ?, avg_cost = ?, sold_today = ?, lost_today = ?
       WHERE shop_id = ? AND product_id = ?`,
      item.price,
      item.qty,
      item.avgCost,
      item.soldToday,
      item.lostToday,
      item.shopId,
      item.productId,
    );
  }

  addDemand(shopId: ShopId, productId: string, sold: number, lost: number): void {
    this.database.run(
      `UPDATE shop_products SET sold_today = sold_today + ?, lost_today = lost_today + ?
       WHERE shop_id = ? AND product_id = ?`,
      sold,
      lost,
      shopId,
      productId,
    );
  }

  resetDayCounters(shopId: ShopId): void {
    this.database.run(
      "UPDATE shop_products SET sold_today = 0, lost_today = 0 WHERE shop_id = ?",
      shopId,
    );
  }

  page(query: StockQuery): Page<StockItem> {
    const [afterShop, afterSort] = query.cursor === null ? [-1, -1] : decodeCursor(query.cursor, 2);
    const rows = this.database.all(
      pageSql,
      afterShop,
      afterSort,
      query.shopId,
      query.shopId,
      searchPattern(query.search),
      query.filter,
      query.filter,
      query.filter,
      query.lowThreshold,
      query.limit + 1,
    );
    return mapPage(
      toPage(rows, query.limit, (row) => [int(row, "shop_id"), int(row, "sort_order")]),
      toStockItem,
    );
  }
}
