import { describe, expect, it } from "vitest";

import { createRng, hashSeed, pickWeighted } from ".";

describe("random", () => {
  it("repeats the same sequence for the same seed", () => {
    const first = createRng(42);
    const second = createRng(42);
    const a = [first.next(), first.next(), first.next()];
    const b = [second.next(), second.next(), second.next()];
    expect(a).toEqual(b);
    expect(createRng(43).next()).not.toBe(a[0]);
  });

  it("stays in range", () => {
    const rng = createRng(7);
    for (let index = 0; index < 1_000; index += 1) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
      const dice = rng.int(1, 3);
      expect(dice).toBeGreaterThanOrEqual(1);
      expect(dice).toBeLessThanOrEqual(3);
    }
  });

  it("derives independent seeds from parts", () => {
    expect(hashSeed(1, 2, 3)).toBe(hashSeed(1, 2, 3));
    expect(hashSeed(1, 2, 3)).not.toBe(hashSeed(1, 2, 4));
    expect(hashSeed()).toBe(0x811c9dc5);
  });

  it("picks by weight and never picks a zero weight", () => {
    const rng = createRng(1);
    const weights = { a: 1, b: 3, c: 0 };
    const counts = { a: 0, b: 0, c: 0 };
    for (let index = 0; index < 4_000; index += 1) {
      const key = rng.pickWeighted(["a", "b", "c"] as const, (item) => weights[item]);
      if (key !== undefined) {
        counts[key] += 1;
      }
    }
    expect(counts.c).toBe(0);
    expect(counts.b / counts.a).toBeGreaterThan(2.5);
  });

  it("returns nothing when there is nothing to pick", () => {
    const rng = createRng(1);
    expect(rng.pickWeighted(["a"], () => 0)).toBeUndefined();
    expect(rng.pickWeighted<string>([], () => 1)).toBeUndefined();
  });

  it("returns a fallback when nothing can be picked", () => {
    const rng = createRng(3);
    expect(rng.pickOr(["a", "b"], () => 0, "z")).toBe("z");
    expect(rng.pickOr(["a"], () => 1, "z")).toBe("a");
  });

  it("falls back to the last weighted item at the upper edge", () => {
    expect(
      pickWeighted(
        () => 1,
        ["x", "y", "z"],
        (item) => (item === "z" ? 0 : 1),
      ),
    ).toBe("y");
  });
});
