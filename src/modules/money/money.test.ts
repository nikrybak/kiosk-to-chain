import { describe, expect, it } from "vitest";

import {
  add,
  applyPercentDiscount,
  divideRound,
  formatDecimal,
  formatMoney,
  formatSignedMoney,
  kopecks,
  MoneyError,
  multiply,
  negate,
  parseRubles,
  rubles,
  subtract,
  sum,
  toRubles,
  zero,
} from ".";

describe("money", () => {
  it("accepts only whole kopecks", () => {
    expect(kopecks(150)).toBe(150);
    expect(() => kopecks(1.5)).toThrow(MoneyError);
    expect(() => kopecks(Number.NaN)).toThrow("целым числом копеек");
  });

  it("converts rubles to kopecks", () => {
    expect(rubles(15_000)).toBe(1_500_000);
    expect(toRubles(kopecks(4_550))).toBe(45.5);
  });

  it("reads rubles typed by a person into kopecks", () => {
    expect(parseRubles("45")).toBe(4_500);
    expect(parseRubles(" 45,5 ")).toBe(4_550);
    expect(parseRubles("45.05")).toBe(4_505);
    expect(parseRubles("45.055")).toBeNull();
    expect(parseRubles("-1")).toBeNull();
    expect(parseRubles("")).toBeNull();
    expect(parseRubles("9".repeat(20))).toBeNull();
  });

  it("does integer arithmetic", () => {
    expect(add(kopecks(100), kopecks(250))).toBe(350);
    expect(subtract(kopecks(100), kopecks(250))).toBe(-150);
    expect(negate(kopecks(70))).toBe(-70);
    expect(multiply(kopecks(4_500), 3)).toBe(13_500);
    expect(sum([kopecks(1), kopecks(2), kopecks(3)])).toBe(6);
    expect(sum([])).toBe(zero);
  });

  it("rounds division and discounts to a kopeck", () => {
    expect(divideRound(kopecks(1_000), 3)).toBe(333);
    expect(divideRound(kopecks(500), 3)).toBe(167);
    expect(applyPercentDiscount(kopecks(2_500), 8)).toBe(2_300);
    expect(applyPercentDiscount(kopecks(1_499), 8)).toBe(1_379);
  });

  it("formats rubles for people", () => {
    expect(formatMoney(kopecks(124_000))).toBe("1 240 ₽");
    expect(formatMoney(kopecks(4_550))).toBe("45,5 ₽");
    expect(formatSignedMoney(kopecks(124_000))).toBe("+1 240 ₽");
    expect(formatSignedMoney(kopecks(-3_400))).toBe("-34 ₽");
    expect(formatDecimal(12_345.678)).toBe("12 345,68");
    expect(formatSignedMoney(zero)).toBe("0 ₽");
  });
});
