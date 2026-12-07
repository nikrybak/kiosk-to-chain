import { describe, expect, it } from "vitest";

import { DomainError, isDomainError } from ".";

describe("DomainError", () => {
  it("carries a code, a player message and a kind", () => {
    const error = new DomainError("out_of_stock", "Товара нет на складе");
    expect(error.code).toBe("out_of_stock");
    expect(error.message).toBe("Товара нет на складе");
    expect(error.kind).toBe("conflict");
    expect(new DomainError("bad", "Плохо", "invalid").kind).toBe("invalid");
  });

  it("is recognised by the guard", () => {
    expect(isDomainError(new DomainError("x", "y"))).toBe(true);
    expect(isDomainError(new Error("x"))).toBe(false);
  });
});
