import { rubles, type Kopecks } from "~/modules/money";

export const stageIds = ["kiosk", "shop", "chain"] as const;

export type StageId = (typeof stageIds)[number];

export type StageDefinition = {
  readonly id: StageId;
  readonly name: string;
  readonly shopKind: string;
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
    shopKind: "Ларёк",
    capacityPerProduct: 40,
    customerFlow: 26,
    maxRulesPerShop: 1,
    rentPerDay: rubles(300),
    salaryPerDay: rubles(0),
    supplierDiscountPercent: 0,
    maxShops: 1,
    openings: ["Продажа с прилавка", "Ручные поставки и одно правило автозаказа"],
  },
  shop: {
    id: "shop",
    name: "Магазин",
    shopKind: "Магазин",
    capacityPerProduct: 150,
    customerFlow: 78,
    maxRulesPerShop: 5,
    rentPerDay: rubles(1200),
    salaryPerDay: rubles(1500),
    supplierDiscountPercent: 0,
    maxShops: 1,
    openings: [
      "Хлеб, молоко, кофе, яблоки и сыр",
      "Больше покупателей и склад побольше",
      "Продавец на зарплате",
    ],
  },
  chain: {
    id: "chain",
    name: "Торговая сеть",
    shopKind: "Магазин сети",
    capacityPerProduct: 150,
    customerFlow: 78,
    maxRulesPerShop: 5,
    rentPerDay: rubles(1200),
    salaryPerDay: rubles(1500),
    supplierDiscountPercent: 8,
    maxShops: 4,
    openings: [
      "Новые точки с отдельными остатками и журналом",
      "Скидка поставщика на все закупки сети",
      "Правила автозаказа на каждую точку",
      "Отчёт по сети и по каждой точке",
    ],
  },
};

export const stageRequirements: Readonly<Record<Exclude<StageId, "kiosk">, StageRequirement>> = {
  shop: {
    minCash: rubles(30000),
    minRevenue: rubles(60000),
    minDaysOnPreviousStage: 5,
    price: rubles(20000),
  },
  chain: {
    minCash: rubles(150000),
    minRevenue: rubles(400000),
    minDaysOnPreviousStage: 15,
    price: rubles(60000),
  },
};

export const newShopPrice = rubles(60_000);
