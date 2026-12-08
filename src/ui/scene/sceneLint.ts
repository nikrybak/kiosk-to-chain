import type { Box, Landmark, Part } from "./blueprint";
import { sceneSize, type World } from "./layout";
import { openingKinds, sceneStandards, solidKinds, textKinds } from "./standards";

export type Issue = {
  readonly rule: string;
  readonly landmark: string;
  readonly part: string;
  readonly message: string;
};

const { tolerance } = sceneStandards;

function right(area: Box): number {
  return area.x + area.width;
}

function bottom(area: Box): number {
  return area.y + area.height;
}

export function intersects(a: Box, b: Box): boolean {
  return (
    a.x < right(b) - tolerance &&
    b.x < right(a) - tolerance &&
    a.y < bottom(b) - tolerance &&
    b.y < bottom(a) - tolerance
  );
}

function contains(outer: Box, inner: Box): boolean {
  return (
    inner.x >= outer.x - tolerance &&
    inner.y >= outer.y - tolerance &&
    right(inner) <= right(outer) + tolerance &&
    bottom(inner) <= bottom(outer) + tolerance
  );
}

function union(parts: readonly Part[]): Box {
  const left = Math.min(...parts.map((item) => item.box.x));
  const top = Math.min(...parts.map((item) => item.box.y));
  return {
    x: left,
    y: top,
    width: Math.max(...parts.map((item) => right(item.box))) - left,
    height: Math.max(...parts.map((item) => bottom(item.box))) - top,
  };
}

function issue(rule: string, landmark: Landmark, part: Part | null, message: string): Issue {
  return { rule, landmark: landmark.id, part: part?.id ?? "", message };
}

function bounds(world: World, landmark: Landmark): readonly Issue[] {
  const frame = { x: 0, y: 0, width: world.width, height: sceneSize.height };
  return landmark.parts
    .filter((item) => !contains(frame, item.box))
    .map((item) => issue("bounds", landmark, item, "деталь выходит за край мира"));
}

function zone(landmark: Landmark): readonly Issue[] {
  const slack = sceneSize.gap / 2;
  const lane = { x: landmark.zone.x - slack, width: landmark.zone.width + slack * 2 };
  return landmark.parts
    .filter((item) => solidKinds.includes(item.kind))
    .filter(
      (item) =>
        item.box.x < lane.x - tolerance || right(item.box) > lane.x + lane.width + tolerance,
    )
    .map((item) => issue("zone", landmark, item, "деталь вылезает из своего участка улицы"));
}

function overlap(landmarks: readonly Landmark[]): readonly Issue[] {
  return landmarks.flatMap((landmark, index) =>
    landmarks
      .slice(index + 1)
      .flatMap((other) =>
        landmark.parts
          .filter((item) => solidKinds.includes(item.kind))
          .flatMap((item) =>
            other.parts
              .filter(
                (foreign) => solidKinds.includes(foreign.kind) && intersects(item.box, foreign.box),
              )
              .map((foreign) =>
                issue("overlap", landmark, item, `налезает на ${other.id}/${foreign.id}`),
              ),
          ),
      ),
  );
}

function clear(landmark: Landmark): readonly Issue[] {
  return landmark.parts
    .filter((item) => textKinds.includes(item.kind))
    .flatMap((item) =>
      landmark.parts
        .filter((other) => other !== item)
        .filter(
          (other) =>
            openingKinds.includes(other.kind) ||
            textKinds.includes(other.kind) ||
            (other.kind === "prop" && !contains(other.box, item.box)),
        )
        .filter((other) => intersects(item.box, other.box))
        .map((other) => issue("clear", landmark, item, `закрывает ${other.id}`)),
    );
}

function text(landmark: Landmark): readonly Issue[] {
  return landmark.parts.flatMap((item) => {
    if (item.text === undefined || item.fontSize === undefined) {
      return textKinds.includes(item.kind) && item.kind !== "chart"
        ? [issue("text", landmark, item, "у таблички нет текста или размера шрифта")]
        : [];
    }
    const needed =
      item.text.length * item.fontSize * sceneStandards.glyphWidth + sceneStandards.textPadding;
    return [
      ...(needed > item.box.width + tolerance
        ? [issue("text", landmark, item, `текст "${item.text}" шире таблички`)]
        : []),
      ...(item.fontSize > item.box.height + tolerance
        ? [issue("text", landmark, item, "шрифт выше таблички")]
        : []),
    ];
  });
}

function ground(landmark: Landmark): readonly Issue[] {
  const floors = [sceneSize.ground, sceneSize.feet];
  return landmark.parts
    .filter((item) => item.kind === "body" || item.standing === true)
    .filter((item) => floors.every((floor) => Math.abs(bottom(item.box) - floor) > tolerance))
    .map((item) => issue("ground", landmark, item, "висит в воздухе или ушло под землю"));
}

function detail(landmark: Landmark): readonly Issue[] {
  if (!landmark.parts.some((item) => item.kind === "body")) {
    return [];
  }
  const kinds = new Set(landmark.parts.map((item) => item.kind));
  return [
    ...(landmark.parts.length < sceneStandards.minParts
      ? [
          issue(
            "detail",
            landmark,
            null,
            `деталей ${String(landmark.parts.length)}, нужно не меньше ${String(sceneStandards.minParts)}`,
          ),
        ]
      : []),
    ...(kinds.size < sceneStandards.minKinds
      ? [
          issue(
            "detail",
            landmark,
            null,
            `видов деталей ${String(kinds.size)}, нужно не меньше ${String(sceneStandards.minKinds)}`,
          ),
        ]
      : []),
  ];
}

function target(landmark: Landmark): readonly Issue[] {
  if (landmark.place === null) {
    return [];
  }
  const area = union(landmark.parts);
  return Math.min(area.width, area.height) < sceneStandards.minTarget
    ? [issue("target", landmark, null, "слишком мелкая цель для пальца")]
    : [];
}

export function lintScene(world: World, landmarks: readonly Landmark[]): readonly Issue[] {
  return [
    ...landmarks.flatMap((landmark) => [
      ...bounds(world, landmark),
      ...zone(landmark),
      ...clear(landmark),
      ...text(landmark),
      ...ground(landmark),
      ...detail(landmark),
      ...target(landmark),
    ]),
    ...overlap(landmarks),
  ];
}
