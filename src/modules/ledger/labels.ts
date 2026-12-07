import type { CountTotalField, MoneyTotalField, OperationSource, OperationType } from "./types";

export const totalFieldLabels: Readonly<Record<MoneyTotalField | CountTotalField, string>> = {
  cash: "Деньги магазина",
  ownerTaken: "Забрано себе",
  revenue: "Выручка",
  cogs: "Себестоимость проданного",
  purchases: "Закупки",
  rent: "Аренда",
  salary: "Зарплата",
  expansion: "Расширение",
  salesCount: "Продаж",
  operationsCount: "Операций",
  unitsSold: "Продано, шт",
  unitsPurchased: "Закуплено, шт",
};

export const operationTypeLabels: Readonly<Record<OperationType, string>> = {
  purchase: "Поставка",
  sale: "Продажа",
  rent: "Аренда",
  salary: "Зарплата",
  expansion: "Расширение",
  withdrawal: "Забрал себе",
};

export const operationSourceLabels: Readonly<Record<OperationSource, string>> = {
  player: "Игрок",
  simulation: "Покупатели",
  automation: "Автозаказ",
  system: "Конец дня",
};
