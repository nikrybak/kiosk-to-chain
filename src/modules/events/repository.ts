import type { Page } from "~/modules/paging";

import type { EventQuery, GameEvent } from "./types";

export interface EventsRepository {
  insert(event: Omit<GameEvent, "id">): GameEvent;
  page(query: EventQuery): Page<GameEvent>;
}
