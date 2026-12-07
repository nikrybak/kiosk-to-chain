import { adaptationConfig } from "~/modules/config";

export function roundDemand(value: number): number {
  return Math.round(value * adaptationConfig.precision) / adaptationConfig.precision;
}

export function clampDemand(value: number, base: number): number {
  return Math.min(
    base * adaptationConfig.maxFactor,
    Math.max(base * adaptationConfig.minFactor, value),
  );
}

export function smooth(demand: number, observed: number, base: number): number {
  return roundDemand(clampDemand(demand + adaptationConfig.alpha * (observed - demand), base));
}
