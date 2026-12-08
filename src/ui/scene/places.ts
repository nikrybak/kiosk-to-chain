import type { IconName } from "~/ui/icons";

import type { ZoneId } from "./layout";

type PlaceDefinition = {
  readonly id: string;
  readonly zone: ZoneId;
  readonly title: string;
  readonly short: string;
  readonly hint: string;
  readonly icon: IconName;
};

export const places = [
  {
    id: "products",
    zone: "warehouse",
    title: "Склад",
    short: "Склад",
    hint: "товары, цены и остатки",
    icon: "crate",
  },
  {
    id: "operations",
    zone: "column",
    title: "Журнал операций",
    short: "Журнал",
    hint: "каждая поставка, продажа и расход",
    icon: "ledger",
  },
  {
    id: "report",
    zone: "office",
    title: "Бухгалтерия",
    short: "Отчёт",
    hint: "отчёт за период и сверка итогов",
    icon: "abacus",
  },
  {
    id: "automation",
    zone: "shops",
    title: "Управляющий",
    short: "Правила",
    hint: "правила автозаказа",
    icon: "clipboard",
  },
  {
    id: "adaptation",
    zone: "billboard",
    title: "Доска спроса",
    short: "Спрос",
    hint: "как спрос учится на продажах",
    icon: "chart",
  },
  {
    id: "growth",
    zone: "site",
    title: "Стройка",
    short: "Рост",
    hint: "этапы и новые точки",
    icon: "crane",
  },
] as const satisfies readonly PlaceDefinition[];

export type Place = (typeof places)[number];

export type PlaceId = Place["id"];

export function placeOf(id: PlaceId): Place {
  return places.find((place) => place.id === id) ?? places[0];
}
