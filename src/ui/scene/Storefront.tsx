import type { ShopDto } from "~/modules/api";
import type { StageId } from "~/modules/config";

import { partOf, partsOf, type Landmark } from "./blueprint";
import { Details } from "./Details";
import { Facade, Sprite } from "./Facade";
import { Plate } from "./Landmarks";
import { sceneSize, type Placement } from "./layout";
import styles from "./scene.module.css";
import { pick, type Awning, type RoofColor, type Tile, type WallColor } from "./sprites";

type Look = {
  readonly wall: WallColor;
  readonly roof: RoofColor;
  readonly awning: Awning;
  readonly window: Tile;
};

const kioskLook: Look = { wall: "Gray", roof: "Yellow", awning: "awningRed", window: "window" };

const shopLooks: readonly Look[] = [
  { wall: "Beige", roof: "Red", awning: "awningGreen", window: "window" },
  { wall: "Gray", roof: "Yellow", awning: "awningRed", window: "windowCheckered" },
  { wall: "Dark", roof: "Grey", awning: "awningGreenRed", window: "window" },
  { wall: "Beige", roof: "Grey", awning: "awningRed", window: "windowCheckered" },
];

type StorefrontProps = {
  readonly placement: Placement;
  readonly landmark: Landmark;
  readonly stage: StageId;
  readonly selected: boolean;
  readonly multiple: boolean;
  readonly headquarters: boolean;
};

function Shelf({
  shop,
  x,
  y,
  width,
  height,
}: Readonly<{ shop: ShopDto; x: number; y: number; width: number; height: number }>) {
  const gap = 3;
  const count = shop.stock.length;
  const bar = (width - gap * (count + 1)) / count;
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={4} className={styles.glass} />
      {shop.stock.map((item, index) => {
        const share = Math.min(1, item.qty / item.capacity);
        const barHeight = Math.max(share > 0 ? 3 : 0, share * (height - 10));
        const left = x + gap + index * (bar + gap);
        return (
          <g key={item.productId}>
            <rect
              x={left}
              y={y + 5}
              width={bar}
              height={height - 10}
              rx={2}
              className={styles.slot}
            />
            <rect
              x={left}
              y={y + height - 5 - barHeight}
              width={bar}
              height={barHeight}
              rx={2}
              fill={item.color}
              className={styles.stockBar}
            >
              <title>{`${item.name}: ${String(item.qty)} из ${String(item.capacity)} шт`}</title>
            </rect>
          </g>
        );
      })}
      <rect x={x} y={y} width={width} height={height * 0.32} className={styles.glare} />
    </g>
  );
}

function AwningRow({
  tile,
  x,
  y,
  width,
  height,
  count,
}: Readonly<{ tile: Awning; x: number; y: number; width: number; height: number; count: number }>) {
  const step = width / count;
  return (
    <g>
      {Array.from({ length: count }, (_, index) => (
        <Sprite
          key={index}
          tile={tile}
          x={x + index * step}
          y={y}
          width={step + 0.6}
          height={height}
        />
      ))}
    </g>
  );
}

function Kiosk({
  landmark,
  look,
  shop,
}: Readonly<{ landmark: Landmark; look: Look; shop: ShopDto }>) {
  const { building } = landmark;
  if (building === null) {
    return null;
  }
  const shelf = partOf(landmark, "shelf").box;
  const awning = partOf(landmark, "awning").box;
  const counter = partOf(landmark, "counter").box;
  const plant = partOf(landmark, "plant").box;
  return (
    <Facade place={building} wall={look.wall} roof={look.roof} seed={0}>
      <Plate part={partOf(landmark, "board")} />
      <Shelf shop={shop} {...shelf} />
      <AwningRow tile={look.awning} {...awning} count={building.cols} />
      <Details landmark={landmark} only={["bulbs"]} />
      <rect {...counter} rx={3} className={styles.counter} />
      <Sprite tile="plant" {...plant} />
    </Facade>
  );
}

function Shop({
  landmark,
  look,
  shop,
  headquarters,
}: Readonly<{ landmark: Landmark; look: Look; shop: ShopDto; headquarters: boolean }>) {
  const { building } = landmark;
  if (building === null) {
    return null;
  }
  const shelf = partOf(landmark, "shelf").box;
  const awning = partOf(landmark, "awning").box;
  const door = partOf(landmark, "door").box;
  const top = building.tile * 0.5;
  const hanging = landmark.parts.find((item) => item.id === "hanging");
  return (
    <Facade place={building} wall={look.wall} roof={look.roof} seed={building.x}>
      <Sprite tile={headquarters ? "anemometer" : "chimney"} {...partOf(landmark, "chimney").box} />
      {partsOf(landmark, "window-").map((item) => (
        <Sprite key={item.id} tile={look.window} {...item.box} className={styles.window} />
      ))}
      <Plate part={partOf(landmark, "board")} />
      <Shelf shop={shop} {...shelf} />
      <AwningRow tile={look.awning} {...awning} count={Math.max(1, building.cols - 2)} />
      <Sprite tile="doorWindowTop" x={door.x} y={door.y} width={door.width} height={top} />
      <Sprite
        tile="doorKnob"
        x={door.x}
        y={door.y + top - 1}
        width={door.width}
        height={door.height - top + 1}
      />
      <Details landmark={landmark} only={["lamp", "mat"]} />
      {hanging === undefined ? null : <Sprite tile="signHangingCoin" {...hanging.box} />}
    </Facade>
  );
}

export function Storefront({
  placement,
  landmark,
  stage,
  selected,
  multiple,
  headquarters,
}: StorefrontProps) {
  const { x, width, top, roof, tile, shop } = placement;
  const kiosk = stage === "kiosk";
  const crown = top - roof - (kiosk ? tile * 0.6 : tile * 0.75);
  return (
    <g className={styles.storefront}>
      {kiosk ? (
        <Kiosk landmark={landmark} look={kioskLook} shop={shop} />
      ) : (
        <Shop
          landmark={landmark}
          look={pick(shopLooks, placement.index)}
          shop={shop}
          headquarters={headquarters}
        />
      )}
      {multiple ? (
        <rect
          x={x - tile * 0.3}
          y={crown - 6}
          width={width + tile * 0.6}
          height={sceneSize.ground - crown + 10}
          rx={10}
          className={selected ? [styles.frame, styles.selected].join(" ") : styles.frame}
        />
      ) : null}
      {shop.debt > 0 ? (
        <text x={x + width / 2} y={crown - 12} textAnchor="middle" className={styles.debt}>
          Долг по расходам
        </text>
      ) : null}
    </g>
  );
}
