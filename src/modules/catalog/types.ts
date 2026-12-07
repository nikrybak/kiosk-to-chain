import type { ProductDefinition } from "~/modules/config";

export type ProductId = string;

export type Product = ProductDefinition & {
  readonly sortOrder: number;
};
