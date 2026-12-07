import type { StageId } from "~/modules/config";
import type { ShopId } from "~/modules/inventory";
import type { Kopecks } from "~/modules/money";

export type GameState = {
  readonly seed: number;
  readonly day: number;
  readonly stage: StageId;
  readonly stageSinceDay: number;
  readonly startingCash: Kopecks;
};

export type Shop = {
  readonly id: ShopId;
  readonly name: string;
  readonly openedDay: number;
  readonly customersPlanned: number;
  readonly customersServed: number;
  readonly rentDebt: Kopecks;
  readonly salaryDebt: Kopecks;
};

export const conditionUnits = ["money", "days", "shops"] as const;

export type ConditionUnit = (typeof conditionUnits)[number];

export type Condition = {
  readonly id: string;
  readonly label: string;
  readonly unit: ConditionUnit;
  readonly have: number;
  readonly need: number;
  readonly met: boolean;
};

export type ExpansionKind = "stage" | "shop";

export type ExpansionOption = {
  readonly kind: ExpansionKind;
  readonly title: string;
  readonly price: Kopecks;
  readonly conditions: readonly Condition[];
  readonly openings: readonly string[];
  readonly ready: boolean;
};
