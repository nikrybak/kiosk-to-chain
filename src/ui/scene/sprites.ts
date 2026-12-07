const root = "/sprites";

export const wallColors = ["Beige", "Gray", "Dark"] as const;
export const roofColors = ["Red", "Yellow", "Grey"] as const;
export const awnings = ["awningRed", "awningGreen", "awningGreenRed"] as const;
export const wallParts = [
  "",
  "Alt",
  "Alt2",
  "MidLeft",
  "MidRight",
  "BottomLeft",
  "BottomMid",
  "BottomRight",
  "TopLeft",
  "TopMid",
  "TopRight",
] as const;
export const roofParts = ["Left", "Mid", "Right", "TopLeft", "TopMid", "TopRight"] as const;

export type WallColor = (typeof wallColors)[number];
export type RoofColor = (typeof roofColors)[number];
export type Awning = (typeof awnings)[number];
export type WallPart = (typeof wallParts)[number];
export type RoofPart = (typeof roofParts)[number];

type Prop =
  | Awning
  | "window"
  | "windowCheckered"
  | "windowLow"
  | "windowLowCheckered"
  | "doorTop"
  | "doorKnob"
  | "doorLock"
  | "doorWindowTop"
  | "doorOpen"
  | "doorOpenTop"
  | "signHangingCoin"
  | "signHangingCup"
  | "chimney"
  | "chimneyLow"
  | "anemometer"
  | "clock"
  | "fenceLow"
  | "cloud1"
  | "cloud2"
  | "cloud3"
  | "bush"
  | "plant"
  | "coinGold"
  | "box"
  | "boxItem";

export type Tile = `house${WallColor}${WallPart}` | `roof${RoofColor}${RoofPart}` | Prop;

export function tileUrl(tile: Tile): string {
  return `${root}/street/${tile}.png`;
}

export const people = ["malePerson", "femalePerson", "maleAdventurer", "femaleAdventurer"] as const;

export type PersonLook = (typeof people)[number];

export const personSprite = {
  width: 96,
  height: 128,
  frames: 10,
  walkFrom: 1,
  walkFrames: 8,
  cheer: 9,
} as const;

export function personUrl(look: PersonLook): string {
  return `${root}/people/${look}.png`;
}

export function pick<T>(list: readonly T[], index: number): T {
  return list[((index % list.length) + list.length) % list.length];
}
