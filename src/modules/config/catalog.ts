import { rubles, type Kopecks } from "~/modules/money";

import type { StageId } from "./stages";

export type ProductDefinition = {
  readonly id: string;
  readonly name: string;
  readonly unit: string;
  readonly supplierPrice: Kopecks;
  readonly basePrice: Kopecks;
  readonly baseDemand: number;
  readonly stage: StageId;
  readonly color: string;
};

export const productDefinitions: readonly ProductDefinition[] = [
  {
    id: "water",
    name: "Вода 0,5 л",
    unit: "шт",
    supplierPrice: rubles(25),
    basePrice: rubles(45),
    baseDemand: 14,
    stage: "kiosk",
    color: "#4ea8de",
  },
  {
    id: "gum",
    name: "Жвачка",
    unit: "шт",
    supplierPrice: rubles(15),
    basePrice: rubles(35),
    baseDemand: 10,
    stage: "kiosk",
    color: "#80ed99",
  },
  {
    id: "chocolate",
    name: "Шоколадка",
    unit: "шт",
    supplierPrice: rubles(45),
    basePrice: rubles(80),
    baseDemand: 9,
    stage: "kiosk",
    color: "#9c6644",
  },
  {
    id: "chips",
    name: "Чипсы",
    unit: "шт",
    supplierPrice: rubles(60),
    basePrice: rubles(110),
    baseDemand: 8,
    stage: "kiosk",
    color: "#ffd166",
  },
  {
    id: "newspaper",
    name: "Газета",
    unit: "шт",
    supplierPrice: rubles(20),
    basePrice: rubles(40),
    baseDemand: 5,
    stage: "kiosk",
    color: "#adb5bd",
  },
  {
    id: "bread",
    name: "Хлеб",
    unit: "шт",
    supplierPrice: rubles(30),
    basePrice: rubles(55),
    baseDemand: 12,
    stage: "shop",
    color: "#e9c46a",
  },
  {
    id: "milk",
    name: "Молоко 1 л",
    unit: "шт",
    supplierPrice: rubles(60),
    basePrice: rubles(95),
    baseDemand: 11,
    stage: "shop",
    color: "#f1faee",
  },
  {
    id: "coffee",
    name: "Кофе 250 г",
    unit: "шт",
    supplierPrice: rubles(250),
    basePrice: rubles(420),
    baseDemand: 4,
    stage: "shop",
    color: "#6f4518",
  },
  {
    id: "apples",
    name: "Яблоки 1 кг",
    unit: "кг",
    supplierPrice: rubles(80),
    basePrice: rubles(140),
    baseDemand: 6,
    stage: "shop",
    color: "#e63946",
  },
  {
    id: "cheese",
    name: "Сыр 200 г",
    unit: "шт",
    supplierPrice: rubles(350),
    basePrice: rubles(590),
    baseDemand: 3,
    stage: "shop",
    color: "#f4a261",
  },
];
