import { rubles, type Kopecks } from "~/modules/money";

export const stageIds = ["kiosk", "shop", "chain"] as const;

export type StageId = (typeof stageIds)[number];

export type StageDefinition = {
  readonly id: StageId;
  readonly name: string;
  readonly headShopName: string;
  readonly capacityPerProduct: number;
  readonly customerFlow: number;
  readonly maxRulesPerShop: number;
  readonly rentPerDay: Kopecks;
  readonly salaryPerDay: Kopecks;
  readonly supplierDiscountPercent: number;
  readonly maxShops: number;
  readonly openings: readonly string[];
};

export type StageRequirement = {
  readonly minCash: Kopecks;
  readonly minRevenue: Kopecks;
  readonly minDaysOnPreviousStage: number;
  readonly price: Kopecks;
};

export const stageDefinitions: Readonly<Record<StageId, StageDefinition>> = {
  kiosk: {
    id: "kiosk",
    name: "Ларёк",
    headShopName: "Ларёк",
    capacityPerProduct: 40,
    customerFlow: 26,
    maxRulesPerShop: 1,
    rentPerDay: rubles(200),
    salaryPerDay: rubles(0),
    supplierDiscountPercent: 0,
    maxShops: 1,
    openings: ["Прилавок на улице и ручные поставки"],
  },
  shop: {
    id: "shop",
    name: "Магазин",
    headShopName: "Магазин",
    capacityPerProduct: 150,
    customerFlow: 78,
    maxRulesPerShop: 5,
    rentPerDay: rubles(1_200),
    salaryPerDay: rubles(1_500),
    supplierDiscountPercent: 0,
    maxShops: 1,
    openings: ["Продавец на зарплате"],
  },
  chain: {
    id: "chain",
    name: "Торговая сеть",
    headShopName: "Головной магазин",
    capacityPerProduct: 150,
    customerFlow: 78,
    maxRulesPerShop: 5,
    rentPerDay: rubles(1_200),
    salaryPerDay: rubles(1_500),
    supplierDiscountPercent: 8,
    maxShops: 4,
    openings: ["Новые точки с отдельными остатками и журналом", "Отчёт по сети и по каждой точке"],
  },
};

export const stageRequirements: Readonly<Record<UpperStageId, StageRequirement>> = {
  shop: {
    minCash: rubles(30_000),
    minRevenue: rubles(60_000),
    minDaysOnPreviousStage: 5,
    price: rubles(20_000),
  },
  chain: {
    minCash: rubles(150_000),
    minRevenue: rubles(400_000),
    minDaysOnPreviousStage: 15,
    price: rubles(60_000),
  },
};

export type UpperStageId = Exclude<StageId, "kiosk">;

export const nextStages: Readonly<Record<StageId, UpperStageId | null>> = {
  kiosk: "shop",
  shop: "chain",
  chain: null,
};

export const newShopPrice = rubles(60_000);

export const newShopReserve = rubles(30_000);

export const branchShopName = "Магазин сети";
