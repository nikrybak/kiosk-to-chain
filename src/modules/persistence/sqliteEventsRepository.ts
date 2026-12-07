import type {
  EventPayload,
  EventQuery,
  EventsRepository,
  EventType,
  GameEvent,
} from "~/modules/events";
import { decodeCursor, mapPage, toPage, type Page } from "~/modules/paging";

import type { Database, Row } from "./database";
import { int, optionalInt, optionalText, text } from "./rows";

function toEvent(row: Row): GameEvent {
  return {
    id: int(row, "id"),
    day: int(row, "day"),
    shopId: optionalInt(row, "shop_id"),
    type: text(row, "type") as EventType,
    productId: optionalText(row, "product_id"),
    ruleId: optionalInt(row, "rule_id"),
    operationId: optionalInt(row, "operation_id"),
    payload: JSON.parse(text(row, "payload")) as EventPayload,
  };
}

export class SqliteEventsRepository implements EventsRepository {
  constructor(private readonly database: Database) {}

  insert(event: Omit<GameEvent, "id">): GameEvent {
    const id = this.database.run(
      `INSERT INTO events (day, shop_id, type, product_id, rule_id, operation_id, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      event.day,
      event.shopId,
      event.type,
      event.productId,
      event.ruleId,
      event.operationId,
      JSON.stringify(event.payload),
    );
    return { ...event, id };
  }

  page(query: EventQuery): Page<GameEvent> {
    const [beforeId] =
      query.cursor === null ? [Number.MAX_SAFE_INTEGER] : decodeCursor(query.cursor, 1);
    const rows = this.database.all(
      `SELECT * FROM events
       WHERE id < ? AND (json_array_length(?) = 0 OR type IN (SELECT value FROM json_each(?)))
       ORDER BY id DESC LIMIT ?`,
      beforeId,
      JSON.stringify(query.types),
      JSON.stringify(query.types),
      query.limit + 1,
    );
    return mapPage(
      toPage(rows, query.limit, (row) => [int(row, "id")]),
      toEvent,
    );
  }
}
