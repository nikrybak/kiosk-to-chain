import type { Page } from "~/modules/paging";

import type { EventsRepository } from "./repository";
import type { EventQuery, GameEvent, NewEvent } from "./types";

export class EventService {
  constructor(private readonly repository: EventsRepository) {}

  record(event: NewEvent): GameEvent {
    return this.repository.insert({
      shopId: null,
      productId: null,
      ruleId: null,
      operationId: null,
      ...event,
    });
  }

  page(query: EventQuery): Page<GameEvent> {
    return this.repository.page(query);
  }
}
