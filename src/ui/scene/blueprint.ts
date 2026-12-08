import type { StageId } from "~/modules/config";

import {
  building,
  column,
  row,
  sceneSize,
  type Building,
  type Placement,
  type World,
  type Zone,
} from "./layout";
import { placeOf, type PlaceId } from "./places";
import { sceneStandards, type PartKind } from "./standards";

export type Box = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

export type Part = {
  readonly id: string;
  readonly kind: PartKind;
  readonly box: Box;
  readonly text?: string;
  readonly fontSize?: number;
  readonly standing?: boolean;
};

export type Landmark = {
  readonly id: string;
  readonly zone: Zone;
  readonly place: PlaceId | null;
  readonly building: Building | null;
  readonly parts: readonly Part[];
};

export type SceneFacts = {
  readonly stage: StageId;
  readonly crates: number;
  readonly rules: number;
  readonly goal: string | null;
};

const { signHeight, signFont } = sceneStandards;

export function box(x: number, y: number, width: number, height: number): Box {
  return { x, y, width, height };
}

function part(id: string, kind: PartKind, area: Box, extra: Partial<Part> = {}): Part {
  return { id, kind, box: area, ...extra };
}

function standing(id: string, kind: PartKind, x: number, width: number, height: number): Part {
  return part(id, kind, box(x, sceneSize.feet - height, width, height), { standing: true });
}

function sign(id: string, x: number, y: number, width: number, text: string): Part {
  return part(id, "sign", box(x, y, width, signHeight), { text, fontSize: signFont });
}

export function partOf(landmark: Landmark, id: string): Part {
  const found = landmark.parts.find((item) => item.id === id);
  if (found === undefined) {
    throw new Error(`Нет детали ${id} у объекта ${landmark.id}`);
  }
  return found;
}

export function partsOf(landmark: Landmark, prefix: string): readonly Part[] {
  return landmark.parts.filter((item) => item.id.startsWith(prefix));
}

function shell(id: string, place: Building): readonly Part[] {
  return [
    part(`${id}-body`, "body", box(place.x, place.top, place.width, place.rows * place.tile)),
    part(
      `${id}-roof`,
      "roof",
      box(
        place.x - place.tile * 0.22,
        place.top - place.roof,
        place.width + place.tile * 0.44,
        place.roof,
      ),
    ),
  ];
}

export const crateSize = 24;
export const maxCrates = 6;

export function warehouse(zone: Zone, crates: number): Landmark {
  const place = building(zone.x + 8, 42, 4, 3);
  const { tile } = place;
  const door = box(place.x + tile * 0.35, row(place, 1) + tile * 0.62, tile * 2.2, 0);
  const doorBox = { ...door, height: sceneSize.ground - door.y };
  const stack = column(place, 3) - 6;
  return {
    id: "warehouse",
    zone,
    place: "products",
    building: place,
    parts: [
      ...shell("warehouse", place),
      ...[1, 2].map((col) =>
        part(
          `window-${String(col)}`,
          "window",
          box(
            column(place, col) + tile * 0.14,
            row(place, 0) + tile * 0.14,
            tile * 0.72,
            tile * 0.56,
          ),
        ),
      ),
      part("door", "door", doorBox),
      sign("sign", door.x, row(place, 1) - tile * 0.1, door.width, placeOf("products").title),
      part("lamp", "light", box(door.x + door.width + 3, door.y - 12, 12, 9)),
      part(
        "vent",
        "prop",
        box(column(place, 3) + tile * 0.2, row(place, 0) + tile * 0.22, tile * 0.6, tile * 0.42),
      ),
      part("pipe", "prop", box(place.x + place.width - 7, place.top, 5, place.rows * tile)),
      standing("dock", "prop", door.x - 4, door.width + 8, sceneSize.feet - sceneSize.ground),
      standing("pallet", "prop", stack, crateSize * 2 + 4, 6),
      ...Array.from({ length: Math.min(crates, maxCrates) }, (_, index) =>
        part(
          `crate-${String(index)}`,
          "prop",
          box(
            stack + 2 + (index % 2) * crateSize,
            sceneSize.feet - 6 - crateSize * (Math.floor(index / 2) + 1),
            crateSize,
            crateSize,
          ),
        ),
      ),
    ],
  };
}

export function office(zone: Zone): Landmark {
  const place = building(zone.x + 3, 48, 3, 4);
  const { tile } = place;
  const door = box(column(place, 2) + tile * 0.1, row(place, 3) - tile * 0.35, tile * 0.8, 0);
  return {
    id: "office",
    zone,
    place: "report",
    building: place,
    parts: [
      ...shell("office", place),
      part(
        "clock",
        "prop",
        box(
          place.x + place.width / 2 - tile * 0.4,
          place.top - place.roof - tile * 0.7,
          tile * 0.8,
          tile * 0.8,
        ),
      ),
      ...[0, 1, 2].flatMap((col) => [
        part(
          `window-${String(col)}`,
          "window",
          box(
            column(place, col) + tile * 0.14,
            row(place, 0) + tile * 0.12,
            tile * 0.72,
            tile * 0.72,
          ),
        ),
        part(
          `sill-${String(col)}`,
          "prop",
          box(column(place, col) + tile * 0.1, row(place, 0) + tile * 0.84, tile * 0.8, 4),
        ),
      ]),
      sign(
        "sign",
        place.x + tile * 0.1,
        row(place, 1) + tile * 0.3,
        place.width - tile * 0.2,
        placeOf("report").title,
      ),
      part(
        "chart",
        "chart",
        box(place.x + tile * 0.16, row(place, 2) + tile * 0.22, tile * 1.72, tile * 1.5),
      ),
      part(
        "ac",
        "prop",
        box(column(place, 2) + tile * 0.12, row(place, 2) + tile * 0.08, tile * 0.76, tile * 0.34),
      ),
      part("canopy", "prop", box(door.x - 4, door.y - 8, door.width + 8, 8)),
      part("door", "door", { ...door, height: sceneSize.ground - door.y }),
      standing("plant", "prop", place.x + tile * 0.2, 18, 24),
      standing("step", "prop", door.x - 2, door.width + 4, sceneSize.feet - sceneSize.ground),
    ],
  };
}

export function noticeColumn(zone: Zone): Landmark {
  const center = zone.x + zone.width / 2;
  const width = 44;
  const top = sceneSize.ground - 156;
  const left = center - width / 2;
  return {
    id: "column",
    zone,
    place: "operations",
    building: null,
    parts: [
      part("column-body", "body", box(left, top + 18, width, sceneSize.feet - top - 18)),
      part("dome", "roof", box(left - 4, top - 8, width + 8, 26)),
      part("finial", "light", box(center - 4, top - 16, 8, 8)),
      part("rim-top", "prop", box(left - 4, top + 16, width + 8, 6)),
      standing("rim-bottom", "prop", left - 4, width + 8, 10),
      ...[0, 1, 2].map((index) =>
        part(
          `poster-${String(index)}`,
          "prop",
          box(left + 5, top + 34 + index * 38, width - 10, 30),
        ),
      ),
      sign("sign", center - 36, top - 46, 72, placeOf("operations").short),
      part("badge", "badge", box(left + width - 11, top + 17, 26, 26)),
    ],
  };
}

export function billboard(zone: Zone): Landmark {
  const board = box(zone.x + 6, sceneSize.ground - 220, zone.width - 12, 128);
  const bottom = board.y + board.height;
  const leg = sceneSize.feet - bottom;
  return {
    id: "billboard",
    zone,
    place: "adaptation",
    building: null,
    parts: [
      part("frame", "body", box(board.x, board.y, board.width, sceneSize.feet - board.y)),
      part("board", "prop", board),
      part("title", "label", box(board.x + 6, board.y + 6, board.width - 12, 18), {
        text: "Спрос и база",
        fontSize: 12,
      }),
      part("chart", "chart", box(board.x + 10, board.y + 30, board.width - 20, board.height - 42)),
      standing("post-left", "prop", board.x + 22, 6, leg),
      standing("post-right", "prop", board.x + board.width - 28, 6, leg),
      standing("ladder", "prop", board.x + board.width / 2 - 8, 16, leg),
      part("light-left", "light", box(board.x + 2, board.y - 10, 14, 8)),
      part("light-right", "light", box(board.x + board.width - 16, board.y - 10, 14, 8)),
      sign("sign", board.x + board.width / 2 - 56, board.y - 34, 112, placeOf("adaptation").title),
    ],
  };
}

export const siteGoalBoard = { width: 120, height: 74 } as const;

export function site(zone: Zone, goal: string | null): Landmark {
  const label = placeOf("growth").title;
  if (goal === null) {
    return {
      id: "site",
      zone,
      place: "growth",
      building: null,
      parts: [
        standing("flowerbed", "body", zone.x + 8, zone.width - 16, 14),
        ...[0, 1, 2, 3].map((index) =>
          standing(`plant-${String(index)}`, "prop", zone.x + 14 + index * 40, 36, 40),
        ),
        standing("bench", "prop", zone.x + 60, 56, 22),
        standing("pole", "prop", zone.x + zone.width - 44, 5, 118),
        part("streetlight", "light", box(zone.x + zone.width - 44, sceneSize.feet - 128, 30, 12)),
        standing("bin", "prop", zone.x + 8, 14, 22),
        sign("sign", zone.x + 8, sceneSize.ground - 96, 120, "Сеть открыта"),
      ],
    };
  }
  const mast = zone.x + zone.width - 24;
  const jib = sceneSize.ground - 214;
  const goalBoard = box(
    zone.x + 8,
    sceneSize.ground - 132,
    siteGoalBoard.width,
    siteGoalBoard.height,
  );
  const fences = Math.floor(zone.width / 30);
  return {
    id: "site",
    zone,
    place: "growth",
    building: null,
    parts: [
      part("mast", "body", box(mast - 5, jib, 10, sceneSize.feet - jib)),
      part("jib", "prop", box(zone.x + 4, jib - 6, mast + 30 - zone.x - 4, 8)),
      part("weight", "prop", box(mast + 8, jib + 2, 18, 14)),
      part("cab", "prop", box(mast - 21, jib + 2, 16, 14)),
      part("hook", "prop", box(zone.x + 20, jib + 2, 24, 44)),
      part("goal-board", "prop", goalBoard),
      part("goal", "label", box(goalBoard.x + 4, goalBoard.y + 6, goalBoard.width - 8, 18), {
        text: goal,
        fontSize: 13,
      }),
      part("progress", "chart", box(goalBoard.x + 10, goalBoard.y + 32, goalBoard.width - 20, 12)),
      part("percent", "label", box(goalBoard.x + 4, goalBoard.y + 50, goalBoard.width - 8, 18), {
        text: "Можно строить!",
        fontSize: 12,
      }),
      ...[goalBoard.x + 24, goalBoard.x + goalBoard.width - 30].map((x, index) =>
        standing(
          `goal-post-${String(index)}`,
          "prop",
          x,
          6,
          sceneSize.feet - goalBoard.y - goalBoard.height,
        ),
      ),
      standing("bricks", "prop", zone.x + zone.width - 70, 40, 44),
      ...Array.from({ length: fences }, (_, index) =>
        standing(`fence-${String(index)}`, "prop", zone.x + index * 30, 31, 30),
      ),
      standing("cone-left", "prop", zone.x + 2, 14, 18),
      standing("cone-right", "prop", zone.x + zone.width - 16, 14, 18),
      sign("sign", zone.x + 12, sceneSize.ground - 166, 112, label),
      part("ready", "badge", box(goalBoard.x + goalBoard.width - 14, goalBoard.y - 14, 28, 28)),
    ],
  };
}

export function manager(x: number, rules: number): Landmark {
  const top = sceneSize.feet - sceneSize.personHeight;
  return {
    id: "manager",
    zone: { x: x - 40, width: 80 },
    place: "automation",
    building: null,
    parts: [
      part("person", "person", box(x - 24, top, 48, sceneSize.personHeight)),
      part("clipboard", "prop", box(x - 22, top + 40, 14, 18)),
      part("bubble", "sign", box(x - 40, top - 34, 80, 24), {
        text: `Правил: ${String(rules)}`,
        fontSize: 12,
      }),
    ],
  };
}

export function storefront(placement: Placement, stage: StageId, multiple: boolean): Landmark {
  const { x, width, top, tile, roof, rows, cols, shop } = placement;
  const id = `shop-${String(placement.shop.id)}`;
  const zone = { x, width };
  if (stage === "kiosk") {
    const counter = sceneSize.ground - tile * 0.55;
    const board = box(x + tile * 0.35, top - roof - tile * 0.5, width - tile * 0.7, tile * 0.46);
    return {
      id,
      zone,
      place: null,
      building: placement,
      parts: [
        ...shell(id, placement),
        part("board", "sign", board, {
          text: shop.name,
          fontSize: Math.round(board.height * 0.62),
        }),
        part(
          "shelf",
          "window",
          box(x + tile * 0.3, top + tile * 0.55, width - tile * 0.6, counter - top - tile * 0.6),
        ),
        part("awning", "prop", box(x - tile * 0.08, top + 2, width + tile * 0.16, tile * 0.5)),
        part("bulbs", "light", box(x, top - 4, width, 6)),
        part("counter", "prop", box(x - tile * 0.1, counter, width + tile * 0.2, tile * 0.16)),
        part(
          "plant",
          "prop",
          box(x - tile * 0.55, sceneSize.ground - tile * 0.6, tile * 0.6, tile * 0.6),
        ),
      ],
    };
  }
  const floor = row(placement, rows - 2);
  const doorX = column(placement, cols - 2);
  const vitrineLeft = x + tile * 0.25;
  const vitrineWidth = doorX - tile * 0.1 - vitrineLeft;
  const board = box(x + tile * 0.15, floor + tile * 0.06, width - tile * 0.3, tile * 0.4);
  const door = box(
    doorX + tile * 0.08,
    floor + tile * 0.52,
    tile * 0.84,
    sceneSize.ground - floor - tile * 0.52,
  );
  return {
    id,
    zone,
    place: null,
    building: placement,
    parts: [
      ...shell(id, placement),
      part(
        "chimney",
        "prop",
        box(column(placement, 1), top - roof - tile * 0.72, tile * 0.8, tile * 0.8),
      ),
      ...Array.from({ length: rows - 2 }, (_, line) =>
        Array.from({ length: cols - 2 }, (_, index) =>
          part(
            `window-${String(line)}-${String(index)}`,
            "window",
            box(
              column(placement, index + 1) + tile * 0.14,
              row(placement, line) + tile * 0.14,
              tile * 0.72,
              tile * 0.72,
            ),
          ),
        ),
      ).flat(),
      part("board", "sign", board, { text: shop.name, fontSize: Math.round(board.height * 0.62) }),
      part(
        "shelf",
        "window",
        box(
          vitrineLeft,
          floor + tile * 0.84,
          vitrineWidth,
          sceneSize.ground - tile * 0.18 - floor - tile * 0.84,
        ),
      ),
      part(
        "awning",
        "prop",
        box(vitrineLeft - tile * 0.1, floor + tile * 0.5, vitrineWidth + tile * 0.2, tile * 0.42),
      ),
      part("door", "door", door),
      part("lamp", "light", box(door.x + door.width + 2, door.y + 4, 8, 10)),
      standing("mat", "prop", door.x, door.width, sceneSize.feet - sceneSize.ground),
      ...(multiple
        ? []
        : [
            part(
              "hanging",
              "prop",
              box(x + width - tile * 0.05, floor + tile * 0.42, tile * 0.7, tile * 0.7),
            ),
          ]),
    ],
  };
}

export function streetFurniture(world: World): Landmark {
  const gaps = [
    world.zones.office,
    world.zones.column,
    world.zones.billboard,
    world.zones.site,
  ].map((zone) => zone.x - sceneSize.gap);
  return {
    id: "street",
    zone: { x: 0, width: world.width },
    place: null,
    building: null,
    parts: gaps.flatMap((start, index) => [
      standing(`pole-${String(index)}`, "prop", start + 6, 5, 118),
      part(`streetlight-${String(index)}`, "light", box(start + 6, sceneSize.feet - 128, 30, 12)),
      standing(`bin-${String(index)}`, "prop", start + sceneSize.gap - 14, 12, 20),
    ]),
  };
}

export function blueprint(world: World, facts: SceneFacts): readonly Landmark[] {
  const { zones } = world;
  const multiple = world.placements.length > 1;
  return [
    warehouse(zones.warehouse, facts.crates),
    office(zones.office),
    noticeColumn(zones.column),
    billboard(zones.billboard),
    site(zones.site, facts.goal),
    ...world.placements.map((placement) => storefront(placement, facts.stage, multiple)),
    manager(world.manager, facts.rules),
    streetFurniture(world),
  ];
}
