import { beforeEach, describe, expect, it } from "vitest";

import { logger } from "~/modules/logger";
import { Database, memoryPath, SqliteEventsRepository } from "~/modules/persistence";

import { EventService } from ".";

describe("EventService", () => {
  let events: EventService;

  beforeEach(() => {
    logger.setSink(() => undefined);
    events = new EventService(new SqliteEventsRepository(Database.open(memoryPath)));
  });

  it("records events with optional links and reads them newest first", () => {
    const first = events.record({ day: 1, type: "day_closed", payload: { revenue: 100 } });
    expect(first).toEqual({
      id: 1,
      day: 1,
      shopId: null,
      productId: null,
      ruleId: null,
      operationId: null,
      type: "day_closed",
      payload: { revenue: 100 },
    });
    events.record({ day: 2, type: "stage_changed", payload: { from: "kiosk", to: "shop" } });
    events.record({ day: 2, type: "day_closed", payload: { revenue: 200 } });
    const page = events.page({ types: [], cursor: null, limit: 2 });
    expect(page.items.map((event) => event.id)).toEqual([3, 2]);
    expect(page.items[1]?.payload).toEqual({ from: "kiosk", to: "shop" });
    expect(events.page({ types: [], cursor: page.nextCursor, limit: 2 }).items).toHaveLength(1);
    expect(events.page({ types: ["day_closed"], cursor: null, limit: 5 }).items).toHaveLength(2);
  });
});
