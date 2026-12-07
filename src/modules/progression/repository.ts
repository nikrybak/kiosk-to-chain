import type { ShopId } from "~/modules/inventory";

import type { GameState, Shop } from "./types";

export interface ProgressionRepository {
  load(): GameState | undefined;
  save(state: GameState): void;
  shops(): readonly Shop[];
  findShop(id: ShopId): Shop | undefined;
  saveShop(shop: Shop): void;
}
