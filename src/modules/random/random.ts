export type Rng = {
  readonly next: () => number;
  readonly int: (minInclusive: number, maxInclusive: number) => number;
  readonly pickWeighted: <T>(items: readonly T[], weightOf: (item: T) => number) => T | undefined;
  readonly pickOr: <T>(items: readonly T[], weightOf: (item: T) => number, fallback: T) => T;
};

const uint32 = 0x1_0000_0000;

export function hashSeed(...parts: readonly number[]): number {
  let hash = 0x811c9dc5;
  for (const part of parts) {
    hash = Math.imul(hash ^ (part >>> 0), 0x01000193) >>> 0;
    hash = Math.imul(hash ^ (hash >>> 15), 0x2c1b3c6d) >>> 0;
  }
  return hash;
}

export function pickWeighted<T>(
  random: () => number,
  items: readonly T[],
  weightOf: (item: T) => number,
): T | undefined {
  const weighted = items
    .map((item) => ({ item, weight: Math.max(0, weightOf(item)) }))
    .filter((entry) => entry.weight > 0);
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  let point = random() * total;
  for (const entry of weighted) {
    point -= entry.weight;
    if (point < 0) {
      return entry.item;
    }
  }
  return weighted.at(-1)?.item;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / uint32;
  };

  return {
    next,
    int: (minInclusive, maxInclusive) =>
      minInclusive + Math.floor(next() * (maxInclusive - minInclusive + 1)),
    pickWeighted: (items, weightOf) => pickWeighted(next, items, weightOf),
    pickOr: (items, weightOf, fallback) => pickWeighted(next, items, weightOf) ?? fallback,
  };
}
