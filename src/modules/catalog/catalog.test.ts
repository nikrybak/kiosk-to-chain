import { describe, expect, it } from "vitest";

import {
  findProduct,
  getProduct,
  isAvailableAt,
  listProducts,
  productsForStage,
  stageRank,
  UnknownProductError,
} from ".";

describe("catalog", () => {
  it("lists products in a stable order", () => {
    const products = listProducts();
    expect(products[0]?.id).toBe("water");
    expect(products.map((product) => product.sortOrder)).toEqual(
      products.map((_product, index) => index + 1),
    );
  });

  it("opens more products on later stages", () => {
    expect(productsForStage("kiosk")).toHaveLength(5);
    expect(productsForStage("shop")).toHaveLength(10);
    expect(productsForStage("chain")).toHaveLength(10);
    expect(stageRank("kiosk")).toBeLessThan(stageRank("chain"));
    expect(isAvailableAt(getProduct("cheese"), "kiosk")).toBe(false);
  });

  it("finds products and explains unknown ids", () => {
    expect(findProduct("milk")?.name).toBe("Молоко 1 л");
    expect(findProduct("nope")).toBeUndefined();
    expect(() => getProduct("nope")).toThrow(UnknownProductError);
    expect(() => getProduct("nope")).toThrow('Товар "nope" не найден в каталоге');
  });
});
