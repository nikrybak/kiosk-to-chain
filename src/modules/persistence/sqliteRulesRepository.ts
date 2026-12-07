import type { Rule, RulesRepository, SkipReason, TargetMode } from "~/modules/automation";
import type { ShopId } from "~/modules/inventory";

import type { Database, Row } from "./database";
import { bool, int, optionalInt, optionalText, text } from "./rows";

function toRule(row: Row): Rule {
  return {
    id: int(row, "id"),
    shopId: int(row, "shop_id"),
    productId: text(row, "product_id"),
    threshold: int(row, "threshold"),
    targetMode: text(row, "target_mode") as TargetMode,
    target: int(row, "target"),
    coverDays: int(row, "cover_days"),
    enabled: bool(row, "enabled"),
    createdDay: int(row, "created_day"),
    firedCount: int(row, "fired_count"),
    skippedCount: int(row, "skipped_count"),
    lastSkipDay: optionalInt(row, "last_skip_day"),
    lastSkipReason: optionalText(row, "last_skip_reason") as SkipReason | null,
  };
}

export class SqliteRulesRepository implements RulesRepository {
  constructor(private readonly database: Database) {}

  list(shopId: ShopId | null): readonly Rule[] {
    return this.database
      .all(
        "SELECT * FROM rules WHERE deleted = 0 AND (? IS NULL OR shop_id = ?) ORDER BY shop_id, id",
        shopId,
        shopId,
      )
      .map(toRule);
  }

  find(id: number): Rule | undefined {
    const row = this.database.get("SELECT * FROM rules WHERE id = ? AND deleted = 0", id);
    return row === undefined ? undefined : toRule(row);
  }

  forProduct(shopId: ShopId, productId: string): readonly Rule[] {
    return this.database
      .all(
        `SELECT * FROM rules WHERE shop_id = ? AND product_id = ? AND enabled = 1 AND deleted = 0
         ORDER BY id`,
        shopId,
        productId,
      )
      .map(toRule);
  }

  insert(rule: Omit<Rule, "id">): Rule {
    const id = this.database.run(
      `INSERT INTO rules (shop_id, product_id, threshold, target_mode, target, cover_days, enabled,
         created_day, fired_count, skipped_count, last_skip_day, last_skip_reason)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      rule.shopId,
      rule.productId,
      rule.threshold,
      rule.targetMode,
      rule.target,
      rule.coverDays,
      rule.enabled ? 1 : 0,
      rule.createdDay,
      rule.firedCount,
      rule.skippedCount,
      rule.lastSkipDay,
      rule.lastSkipReason,
    );
    return { ...rule, id };
  }

  save(rule: Rule): void {
    this.database.run(
      `UPDATE rules SET product_id = ?, threshold = ?, target_mode = ?, target = ?, cover_days = ?,
         enabled = ?, fired_count = ?, skipped_count = ?, last_skip_day = ?, last_skip_reason = ?
       WHERE id = ?`,
      rule.productId,
      rule.threshold,
      rule.targetMode,
      rule.target,
      rule.coverDays,
      rule.enabled ? 1 : 0,
      rule.firedCount,
      rule.skippedCount,
      rule.lastSkipDay,
      rule.lastSkipReason,
      rule.id,
    );
  }

  remove(id: number): void {
    this.database.run("UPDATE rules SET deleted = 1, enabled = 0 WHERE id = ?", id);
  }

  count(shopId: ShopId): number {
    return this.database.all("SELECT id FROM rules WHERE shop_id = ? AND deleted = 0", shopId)
      .length;
  }
}
