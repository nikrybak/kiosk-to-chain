import { gameConfig, simulationConfig } from "~/modules/config";
import type { ShopId } from "~/modules/inventory";
import type { Kopecks } from "~/modules/money";
import { createRng, hashSeed } from "~/modules/random";

import type { Offer, Wish } from "./types";

const flowSalt = 0x5eed;

export function weekdayMultiplier(day: number): number {
  return simulationConfig.weekdayMultipliers[(day - gameConfig.firstDay) % gameConfig.daysPerWeek];
}

export function plannedCustomers(seed: number, day: number, shopId: ShopId, flow: number): number {
  const rng = createRng(hashSeed(seed, day, shopId, flowSalt));
  const noise = 1 + simulationConfig.flowNoise * (2 * rng.next() - 1);
  const planned = Math.round(flow * weekdayMultiplier(day) * noise);
  return Math.min(simulationConfig.maxCustomersPerDay, Math.max(0, planned));
}

export function priceFactor(basePrice: Kopecks, price: Kopecks): number {
  const factor = (basePrice / price) ** simulationConfig.priceElasticity;
  return Math.min(
    simulationConfig.maxPriceFactor,
    Math.max(simulationConfig.minPriceFactor, factor),
  );
}

export function chooseWish(
  seed: number,
  day: number,
  shopId: ShopId,
  index: number,
  offers: readonly Offer[],
): Wish | null {
  const rng = createRng(hashSeed(seed, day, shopId, index + 1));
  const offer = rng.pickWeighted(
    offers,
    (item) => item.demand * priceFactor(item.basePrice, item.price),
  );
  if (offer === undefined) {
    return null;
  }
  const [single] = simulationConfig.quantityWeights;
  const quantity = rng.pickOr(simulationConfig.quantityWeights, (item) => item.weight, single);
  return { productId: offer.productId, qty: quantity.quantity };
}
