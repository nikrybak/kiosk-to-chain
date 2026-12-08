import type { ShopDto } from "~/modules/api";
import type { StageId } from "~/modules/config";

export const sceneSize = {
  height: 640,
  ground: 500,
  feet: 520,
  margin: 20,
  gap: 48,
  roadLine: 592,
  personHeight: 84,
  queueStep: 40,
  floaterTop: 170,
  branchWidth: 250,
  managerRoom: 84,
} as const;

export const zoneIds = ["warehouse", "office", "column", "shops", "billboard", "site"] as const;

export type ZoneId = (typeof zoneIds)[number];

const zoneWidths: Readonly<Record<ZoneId, number>> = {
  warehouse: 184,
  office: 150,
  column: 52,
  shops: 450,
  billboard: 160,
  site: 180,
};

export type Zone = { readonly x: number; readonly width: number };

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

export type World = {
  readonly width: number;
  readonly zones: Readonly<Record<ZoneId, Zone>>;
  readonly placements: readonly Placement[];
  readonly manager: number;
};

type Plan = { readonly cols: number; readonly rows: number; readonly tile: number };

const plans: Readonly<Record<StageId, Plan>> = {
  kiosk: { cols: 4, rows: 2, tile: 62 },
  shop: { cols: 5, rows: 4, tile: 54 },
  chain: { cols: 4, rows: 3, tile: 54 },
};

const roofShare = 0.5;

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

function zonesFor(shops: number): { zones: Record<ZoneId, Zone>; width: number } {
  const widths = { ...zoneWidths, shops: zoneWidths.shops + (shops - 1) * sceneSize.branchWidth };
  const starts = zoneIds.reduce<readonly number[]>(
    (list, _, index) =>
      index === 0
        ? [sceneSize.margin]
        : [...list, list[index - 1] + widths[zoneIds[index - 1]] + sceneSize.gap],
    [],
  );
  const zones = Object.fromEntries(
    zoneIds.map((id, index) => [id, { x: starts[index], width: widths[id] }]),
  ) as Record<ZoneId, Zone>;
  return { zones, width: zones.site.x + zones.site.width + sceneSize.margin };
}

function placeShops(stage: StageId, shops: readonly ShopDto[], zone: Zone): readonly Placement[] {
  const plan = plans[stage];
  const room = zone.width - sceneSize.managerRoom - sceneSize.gap * shops.length;
  const tile = Math.min(plan.tile, room / shops.length / plan.cols);
  const width = tile * plan.cols;
  const used = width * shops.length + sceneSize.gap * (shops.length - 1);
  const start = zone.x + zone.width - sceneSize.managerRoom - used;
  return shops.map((shop, index) => {
    const place = building(start + index * (width + sceneSize.gap), tile, plan.cols, plan.rows);
    return { ...place, shop, index, door: doorOf(place, stage) };
  });
}

export function worldLayout(stage: StageId, shops: readonly ShopDto[]): World {
  const { zones, width } = zonesFor(Math.max(1, shops.length));
  return {
    width,
    zones,
    placements: placeShops(stage, shops, zones.shops),
    manager: zones.shops.x + zones.shops.width - sceneSize.managerRoom / 2,
  };
}
