import type { ReactNode } from "react";

import { column, row, type Building } from "./layout";
import {
  pick,
  tileUrl,
  type RoofColor,
  type RoofPart,
  type Tile,
  type WallColor,
  type WallPart,
} from "./sprites";

const seam = 0.6;
const overhang = 0.22;
const wallTextures: readonly WallPart[] = ["", "", "Alt", "", "Alt2"];

type FacadeProps = {
  readonly place: Building;
  readonly wall: WallColor;
  readonly roof: RoofColor;
  readonly seed: number;
  readonly children?: ReactNode;
};

export function Sprite({
  tile,
  x,
  y,
  width,
  height,
  className,
}: Readonly<{
  tile: Tile;
  x: number;
  y: number;
  width: number;
  height: number;
  className?: string;
}>) {
  return (
    <image
      href={tileUrl(tile)}
      x={x}
      y={y}
      width={width}
      height={height}
      preserveAspectRatio="none"
      className={className}
    />
  );
}

function wallPart(place: Building, col: number, line: number, seed: number): WallPart {
  const side = col === 0 ? "Left" : col === place.cols - 1 ? "Right" : "Mid";
  if (line === place.rows - 1) {
    return `Bottom${side}`;
  }
  if (line === 0) {
    return `Top${side}`;
  }
  return side === "Mid" ? pick(wallTextures, seed + col * 7 + line * 3) : `Mid${side}`;
}

function roofPart(col: number, cols: number, top: boolean): RoofPart {
  const side = col === 0 ? "Left" : col === cols - 1 ? "Right" : "Mid";
  return top ? `Top${side}` : side;
}

export function Facade({ place, wall, roof, seed, children }: FacadeProps) {
  const roofWidth = place.width + place.tile * overhang * 2;
  const roofTile = roofWidth / place.cols;
  const roofLeft = place.x - place.tile * overhang;
  const roofHalf = place.roof / 2;
  return (
    <g>
      {Array.from({ length: place.rows }, (_, line) =>
        Array.from({ length: place.cols }, (_, col) => (
          <Sprite
            key={`${String(line)}-${String(col)}`}
            tile={`house${wall}${wallPart(place, col, line, seed)}`}
            x={column(place, col)}
            y={row(place, line)}
            width={place.tile + seam}
            height={place.tile + seam}
          />
        )),
      )}
      {[true, false].map((top, layer) =>
        Array.from({ length: place.cols }, (_, col) => (
          <Sprite
            key={`roof-${String(layer)}-${String(col)}`}
            tile={`roof${roof}${roofPart(col, place.cols, top)}`}
            x={roofLeft + col * roofTile}
            y={place.top - place.roof + layer * roofHalf}
            width={roofTile + seam}
            height={roofHalf + seam}
          />
        )),
      )}
      {children}
    </g>
  );
}
