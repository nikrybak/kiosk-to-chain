import type { ShopDto } from "~/modules/api";
import type { StageId } from "~/modules/config";

import { Facade, Sprite } from "./Facade";
import { column, row, sceneSize, type Building, type Placement } from "./layout";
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

const neighbourLooks: readonly Look[] = [
  { wall: "Dark", roof: "Red", awning: "awningGreen", window: "windowLowCheckered" },
  { wall: "Beige", roof: "Yellow", awning: "awningRed", window: "windowLow" },
];

type StorefrontProps = {
  readonly placement: Placement;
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
              <title>
                {item.name}: {item.qty} из {item.capacity} шт
              </title>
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

function Board({
  name,
  x,
  y,
  width,
  height,
}: Readonly<{ name: string; x: number; y: number; width: number; height: number }>) {
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={height / 4} className={styles.board} />
      <text
        x={x + width / 2}
        y={y + height * 0.7}
        textAnchor="middle"
        className={styles.boardText}
        style={{ fontSize: `${String(Math.round(height * 0.62))}px` }}
      >
        {name}
      </text>
    </g>
  );
}

function UpperWindows({ place, look }: Readonly<{ place: Building; look: Look }>) {
  const size = place.tile * 0.72;
  const inset = (place.tile - size) / 2;
  return (
    <g>
      {Array.from({ length: place.rows - 2 }, (_, line) =>
        Array.from({ length: place.cols - 2 }, (_, index) => (
          <Sprite
            key={`${String(line)}-${String(index)}`}
            tile={look.window}
            x={column(place, index + 1) + inset}
            y={row(place, line) + inset}
            width={size}
            height={size}
            className={styles.window}
          />
        )),
      )}
    </g>
  );
}

function Kiosk({ placement, look }: Readonly<{ placement: Placement; look: Look }>) {
  const { x, width, top, tile, roof, shop } = placement;
  const counter = sceneSize.ground - tile * 0.55;
  return (
    <Facade place={placement} wall={look.wall} roof={look.roof} seed={placement.index}>
      <Board
        name={shop.name}
        x={x + tile * 0.35}
        y={top - roof - tile * 0.5}
        width={width - tile * 0.7}
        height={tile * 0.46}
      />
      <Shelf
        shop={shop}
        x={x + tile * 0.3}
        y={top + tile * 0.55}
        width={width - tile * 0.6}
        height={counter - top - tile * 0.6}
      />
      <AwningRow
        tile={look.awning}
        x={x - tile * 0.08}
        y={top + 2}
        width={width + tile * 0.16}
        height={tile * 0.5}
        count={placement.cols}
      />
      <rect
        x={x - tile * 0.1}
        y={counter}
        width={width + tile * 0.2}
        height={tile * 0.16}
        rx={3}
        className={styles.counter}
      />
      <Sprite
        tile="plant"
        x={x - tile * 0.55}
        y={sceneSize.ground - tile * 0.6}
        width={tile * 0.6}
        height={tile * 0.6}
      />
    </Facade>
  );
}

function Shop({
  placement,
  look,
  headquarters,
  single,
}: Readonly<{ placement: Placement; look: Look; headquarters: boolean; single: boolean }>) {
  const { x, width, top, tile, roof, rows, cols, shop } = placement;
  const floor = row(placement, rows - 2);
  const doorX = column(placement, cols - 2);
  const vitrineLeft = x + tile * 0.25;
  const vitrineWidth = doorX - tile * 0.1 - vitrineLeft;
  return (
    <Facade place={placement} wall={look.wall} roof={look.roof} seed={placement.index + 3}>
      <Sprite
        tile={headquarters ? "anemometer" : "chimney"}
        x={column(placement, 1)}
        y={top - roof - tile * 0.72}
        width={tile * 0.8}
        height={tile * 0.8}
      />
      <UpperWindows place={placement} look={look} />
      <Board
        name={shop.name}
        x={x + tile * 0.15}
        y={floor + tile * 0.06}
        width={width - tile * 0.3}
        height={tile * 0.4}
      />
      <Shelf
        shop={shop}
        x={vitrineLeft}
        y={floor + tile * 0.84}
        width={vitrineWidth}
        height={sceneSize.ground - tile * 0.18 - floor - tile * 0.84}
      />
      <AwningRow
        tile={look.awning}
        x={vitrineLeft - tile * 0.1}
        y={floor + tile * 0.5}
        width={vitrineWidth + tile * 0.2}
        height={tile * 0.42}
        count={Math.max(1, cols - 2)}
      />
      <Sprite
        tile="doorWindowTop"
        x={doorX + tile * 0.08}
        y={floor + tile * 0.52}
        width={tile * 0.84}
        height={tile * 0.5}
      />
      <Sprite
        tile="doorKnob"
        x={doorX + tile * 0.08}
        y={floor + tile}
        width={tile * 0.84}
        height={tile}
      />
      {single ? (
        <Sprite
          tile="signHangingCoin"
          x={x + width - tile * 0.05}
          y={floor + tile * 0.42}
          width={tile * 0.7}
          height={tile * 0.7}
        />
      ) : null}
    </Facade>
  );
}

export function Neighbour({ place, index }: Readonly<{ place: Building; index: number }>) {
  const look = pick(neighbourLooks, index);
  return (
    <g className={styles.neighbour}>
      <Facade place={place} wall={look.wall} roof={look.roof} seed={index + 11}>
        <Sprite
          tile="chimneyLow"
          x={column(place, place.cols - 1)}
          y={place.top - place.roof - place.tile * 0.6}
          width={place.tile * 0.7}
          height={place.tile * 0.7}
        />
        {Array.from({ length: place.rows - 1 }, (_, line) =>
          Array.from({ length: place.cols }, (_, col) => (
            <Sprite
              key={`${String(line)}-${String(col)}`}
              tile={look.window}
              x={column(place, col) + place.tile * 0.16}
              y={row(place, line) + place.tile * 0.14}
              width={place.tile * 0.68}
              height={place.tile * 0.68}
              className={styles.window}
            />
          )),
        )}
        <Sprite
          tile="doorTop"
          x={column(place, 1) + place.tile * 0.1}
          y={row(place, place.rows - 1) - place.tile * 0.45}
          width={place.tile * 0.8}
          height={place.tile * 0.5}
        />
        <Sprite
          tile="doorLock"
          x={column(place, 1) + place.tile * 0.1}
          y={row(place, place.rows - 1) + place.tile * 0.05}
          width={place.tile * 0.8}
          height={place.tile * 0.95}
        />
      </Facade>
    </g>
  );
}

export function Storefront({
  placement,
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
        <Kiosk placement={placement} look={kioskLook} />
      ) : (
        <Shop
          placement={placement}
          look={pick(shopLooks, placement.index)}
          headquarters={headquarters}
          single={!multiple}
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
