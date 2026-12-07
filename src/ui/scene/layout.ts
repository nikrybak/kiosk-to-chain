import type { ShopDto } from "~/modules/api";
import type { StageId } from "~/modules/config";

export const sceneSize = {
  width: 960,
  height: 400,
  ground: 292,
  feet: 312,
  margin: 40,
  gap: 28,
  roadLine: 370,
  personHeight: 78,
  queueStep: 38,
  floaterTop: 64,
} as const;

export type Building = {
  readonly x: number;
  readonly tile: number;
  readonly cols: number;
  readonly rows: number;
  readonly width: number;
  readonly top: number;
  readonly roof: number;
};

export type Placement = Building & {
  readonly shop: ShopDto;
  readonly index: number;
  readonly door: number;
};

type Plan = { readonly cols: number; readonly rows: number; readonly tile: number };

const plans: Readonly<Record<StageId, Plan>> = {
  kiosk: { cols: 4, rows: 2, tile: 62 },
  shop: { cols: 5, rows: 4, tile: 54 },
  chain: { cols: 4, rows: 3, tile: 54 },
};

const roofShare = 0.5;
const kioskStart = 0.42;
const neighbourPlan: Plan = { cols: 3, rows: 3, tile: 50 };

export function building(x: number, tile: number, cols: number, rows: number): Building {
  const roof = tile * roofShare;
  return {
    x,
    tile,
    cols,
    rows,
    width: tile * cols,
    top: sceneSize.ground - tile * rows,
    roof,
  };
}

export function row(place: Building, index: number): number {
  return place.top + index * place.tile;
}

export function column(place: Building, index: number): number {
  return place.x + index * place.tile;
}

function doorOf(place: Building, stage: StageId): number {
  return stage === "kiosk"
    ? place.x + place.width / 2
    : column(place, place.cols - 2) + place.tile / 2;
}

export function placeShops(stage: StageId, shops: readonly ShopDto[]): readonly Placement[] {
  const plan = plans[stage];
  const room = sceneSize.width - sceneSize.margin * 2 - sceneSize.gap * (shops.length - 1);
  const tile = Math.min(plan.tile, room / shops.length / plan.cols);
  const width = tile * plan.cols;
  const used = width * shops.length + sceneSize.gap * (shops.length - 1);
  const start = stage === "kiosk" ? sceneSize.width * kioskStart : (sceneSize.width - used) / 2;
  return shops.map((shop, index) => {
    const place = building(start + index * (width + sceneSize.gap), tile, plan.cols, plan.rows);
    return { ...place, shop, index, door: doorOf(place, stage) };
  });
}

export function placeNeighbours(placements: readonly Placement[]): readonly Building[] {
  if (placements.length !== 1) {
    return [];
  }
  const [only] = placements;
  const { cols, rows, tile } = neighbourPlan;
  const width = cols * tile;
  return [
    building(only.x - sceneSize.gap - width * 1.5, tile, cols, rows),
    building(only.x + only.width + sceneSize.gap + tile, tile, cols, rows + 1),
  ];
}
