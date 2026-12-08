import { describe, expect, it } from "vitest";

import type { ReportDto, ShopDto, TotalsDto } from "~/modules/api";
import { gameConfig, stageDefinitions, stageIds, type StageId } from "~/modules/config";
import { countTotalFields, moneyTotalFields } from "~/modules/ledger";
import { shopName } from "~/modules/progression";

import { blueprint, box, maxCrates, type Landmark, type SceneFacts } from "./blueprint";
import { sceneSize, worldLayout } from "./layout";
import { lintScene } from "./sceneLint";

const totals = Object.fromEntries(
  [...moneyTotalFields, ...countTotalFields].map((field) => [field, 0]),
) as TotalsDto;

const today: ReportDto = {
  scope: 0,
  from: 1,
  to: 1,
  revenue: 0,
  cogs: 0,
  grossProfit: 0,
  rent: 0,
  salary: 0,
  operatingExpenses: 0,
  result: 0,
  purchases: 0,
  expansion: 0,
  ownerTaken: 0,
  cashStart: 0,
  cashEnd: 0,
  cashFlow: 0,
  cashFlowMatches: true,
  salesCount: 0,
  unitsSold: 0,
  operationsCount: 0,
};

function shops(stage: StageId, count: number): readonly ShopDto[] {
  return Array.from({ length: count }, (_, index) => {
    const id = gameConfig.headShopId + index;
    return {
      id,
      name: shopName(stage, id, gameConfig.headShopId),
      openedDay: 1,
      customersPlanned: 0,
      customersServed: 0,
      queue: 0,
      debt: 0,
      rules: 0,
      totals,
      today,
      stock: [],
    };
  });
}

const goals = [null, "Магазин", "Торговая сеть", "Новая точка"] as const;

const cases = stageIds.flatMap((stage) =>
  Array.from({ length: stageDefinitions[stage].maxShops }, (_, index) => index + 1).flatMap(
    (count) =>
      goals.flatMap((goal) =>
        [0, maxCrates].map((crates) => ({ stage, count, goal, crates, rules: 99 })),
      ),
  ),
);

function scene(stage: StageId, count: number, facts: Omit<SceneFacts, "stage">) {
  const world = worldLayout(stage, shops(stage, count));
  return { world, landmarks: blueprint(world, { stage, ...facts }) };
}

function moved(landmarks: readonly Landmark[], id: string, change: Partial<Landmark>) {
  return landmarks.map((landmark) => (landmark.id === id ? { ...landmark, ...change } : landmark));
}

describe("линтер сцены", () => {
  it.each(cases)(
    "$stage, точек $count, цель $goal, ящиков $crates: чертёж чистый",
    ({ stage, count, goal, crates, rules }) => {
      const { world, landmarks } = scene(stage, count, { goal, crates, rules });
      expect(lintScene(world, landmarks)).toEqual([]);
    },
  );

  it("ловит фонарь, который стоит на фасаде", () => {
    const { world, landmarks } = scene("kiosk", 1, { goal: null, crates: 0, rules: 0 });
    const office = landmarks.find((landmark) => landmark.id === "office");
    const lamp = {
      id: "lamp-x",
      kind: "light" as const,
      box: box(office?.parts[0]?.box.x ?? 0, 400, 30, 12),
    };
    const broken = moved(landmarks, "street", {
      parts: [...(landmarks.at(-1)?.parts ?? []), lamp],
    });
    expect(lintScene(world, broken).map((issue) => issue.rule)).toContain("overlap");
  });

  it("ловит длинный текст, висящую деталь, бедный объект и мелкую цель", () => {
    const { world } = scene("kiosk", 1, { goal: null, crates: 0, rules: 0 });
    const poor: Landmark = {
      id: "poor",
      zone: { x: 10, width: 40 },
      place: "products",
      building: null,
      parts: [
        {
          id: "body",
          kind: "body",
          box: box(10, sceneSize.ground - 30, 30, 30),
        },
        {
          id: "sign",
          kind: "sign",
          box: box(10, 100, 30, 10),
          text: "Очень длинная вывеска",
          fontSize: 13,
        },
        { id: "label", kind: "label", box: box(10, 200, 30, 20) },
        { id: "box", kind: "prop", box: box(12, 300, 10, 10), standing: true },
        { id: "out", kind: "prop", box: box(-20, 300, 10, 10) },
        { id: "window", kind: "window", box: box(10, 105, 10, 10) },
        { id: "far", kind: "window", box: box(200, 400, 10, 10) },
      ],
    };
    const tiny: Landmark = {
      id: "tiny",
      zone: { x: 600, width: 40 },
      place: "report",
      building: null,
      parts: [{ id: "body", kind: "body", box: box(600, sceneSize.ground - 20, 20, 20) }],
    };
    const rules = new Set(lintScene(world, [poor, tiny]).map((issue) => issue.rule));
    expect([...rules].sort()).toEqual(
      ["bounds", "clear", "detail", "ground", "target", "text", "zone"].sort(),
    );
  });
});
