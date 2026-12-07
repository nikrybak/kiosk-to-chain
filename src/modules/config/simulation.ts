export const simulationConfig = {
  weekdayMultipliers: [1, 0.9, 0.95, 1, 1.15, 1.3, 1.2],
  flowNoise: 0.15,
  quantityWeights: [
    { quantity: 1, weight: 0.55 },
    { quantity: 2, weight: 0.3 },
    { quantity: 3, weight: 0.15 },
  ],
  priceElasticity: 1.5,
  minPriceFactor: 0.25,
  maxPriceFactor: 4,
  maxCustomersPerDay: 1_000,
} as const;
