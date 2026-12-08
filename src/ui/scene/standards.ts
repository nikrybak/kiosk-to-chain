export const sceneStandards = {
  minParts: 8,
  minKinds: 4,
  minTarget: 48,
  glyphWidth: 0.6,
  textPadding: 8,
  tolerance: 0.5,
  signHeight: 22,
  signFont: 13,
} as const;

export const partKinds = [
  "body",
  "roof",
  "window",
  "door",
  "sign",
  "label",
  "chart",
  "prop",
  "light",
  "badge",
  "person",
] as const;

export type PartKind = (typeof partKinds)[number];

export const solidKinds: readonly PartKind[] = [
  "body",
  "roof",
  "window",
  "door",
  "sign",
  "label",
  "chart",
  "light",
];

export const textKinds: readonly PartKind[] = ["sign", "label", "chart"];

export const openingKinds: readonly PartKind[] = ["window", "door", "light"];
