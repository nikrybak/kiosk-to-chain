"use client";

import { uiConfig, weekdayNames } from "~/modules/config";
import { units } from "~/ui/format";
import { useGame, useNarrow, type SceneEvent } from "~/ui/game";

import { Sprite } from "./Facade";
import { placeNeighbours, placeShops, sceneSize, type Placement } from "./layout";
import { Person, Queue } from "./People";
import styles from "./scene.module.css";
import { Neighbour, Storefront } from "./Storefront";
import { Truck } from "./Truck";

const floaterClass: Readonly<Record<SceneEvent["kind"], string>> = {
  sale: styles.floatGain,
  lost: styles.floatLoss,
  purchase: styles.floatInfo,
  rule: styles.floatRule,
  day: styles.floatInfo,
  grow: styles.floatGain,
  cash: styles.floatOwner,
  spend: styles.floatLoss,
};

function narrowView(place: Placement): string {
  const width = sceneSize.width * 0.55;
  const left = Math.min(Math.max(0, place.door - width * 0.62), sceneSize.width - width);
  const top = sceneSize.height * 0.22;
  return `${String(left)} ${String(top)} ${String(width)} ${String(sceneSize.height - top)}`;
}

function weekday(day: number): string {
  return weekdayNames[(day - 1) % weekdayNames.length];
}

function Floaters({
  events,
  placements,
}: Readonly<{ events: readonly SceneEvent[]; placements: readonly Placement[] }>) {
  return (
    <g>
      {events
        .filter((event) => event.kind !== "day")
        .map((event, index) => {
          const place = placements.find((item) => item.shop.id === event.shopId) ?? placements[0];
          const y = Math.max(sceneSize.floaterTop, place.top - place.roof - 18) + (index % 3) * 26;
          return (
            <g key={event.id} className={styles.floater}>
              {event.kind === "sale" || event.kind === "cash" ? (
                <Sprite tile="coinGold" x={place.door - 64} y={y - 20} width={24} height={24} />
              ) : null}
              <text
                x={place.door}
                y={y}
                textAnchor="middle"
                className={[styles.floaterText, floaterClass[event.kind]].join(" ")}
              >
                {event.label}
              </text>
            </g>
          );
        })}
    </g>
  );
}

function Walkers({
  events,
  placements,
}: Readonly<{ events: readonly SceneEvent[]; placements: readonly Placement[] }>) {
  return (
    <g>
      {events
        .filter((event) => event.kind === "sale" || event.kind === "lost")
        .map((event) => {
          const place = placements.find((item) => item.shop.id === event.shopId) ?? placements[0];
          return (
            <Person
              key={event.id}
              x={place.door - 20}
              index={event.id}
              pose="walk"
              facing={event.kind === "sale" ? "right" : "left"}
              className={event.kind === "sale" ? styles.leaveHappy : styles.leaveSad}
              carrying={event.kind === "sale" ? "bag" : "nothing"}
            />
          );
        })}
    </g>
  );
}

const clouds = [
  { tile: "cloud1", x: 180, y: 40, width: 128, className: styles.cloudSlow },
  { tile: "cloud2", x: 520, y: 70, width: 110, className: styles.cloudFast },
  { tile: "cloud3", x: 760, y: 30, width: 120, className: styles.cloudSlow },
] as const;

const skyline = [
  [10, 150, 80, 150],
  [96, 118, 64, 182],
  [250, 168, 70, 132],
  [600, 140, 96, 160],
  [712, 100, 70, 200],
  [800, 156, 60, 144],
  [880, 124, 76, 176],
] as const;

const lamps = [56, 372, 684, 944] as const;
const bushes = [16, 290, 680, 930] as const;

function Street() {
  const pavementSeams = Array.from(
    { length: Math.ceil(sceneSize.width / 48) },
    (_, index) => index * 48,
  );
  return (
    <g>
      <rect
        y={sceneSize.ground}
        width={sceneSize.width}
        height={sceneSize.feet + 16 - sceneSize.ground}
        className={styles.pavement}
      />
      {pavementSeams.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x - 10}
          y1={sceneSize.ground}
          y2={sceneSize.feet + 16}
          className={styles.seam}
        />
      ))}
      <rect y={sceneSize.feet + 16} width={sceneSize.width} height={8} className={styles.curb} />
      <rect
        y={sceneSize.feet + 24}
        width={sceneSize.width}
        height={sceneSize.height - sceneSize.feet - 24}
        className={styles.road}
      />
      <line
        x1={0}
        x2={sceneSize.width}
        y1={sceneSize.roadLine}
        y2={sceneSize.roadLine}
        className={styles.roadLine}
      />
    </g>
  );
}

function Lamp({ x }: Readonly<{ x: number }>) {
  const foot = sceneSize.feet + 12;
  return (
    <g>
      <rect x={x - 2.5} y={foot - 118} width={5} height={118} rx={2} className={styles.lampPost} />
      <path
        d={`M ${String(x)} ${String(foot - 116)} q 0 -10 14 -10 h 6`}
        className={styles.lampArm}
      />
      <rect x={x + 12} y={foot - 128} width={16} height={9} rx={3} className={styles.lampHead} />
      <rect x={x + 14} y={foot - 120} width={12} height={4} rx={2} className={styles.lampLight} />
    </g>
  );
}

function Backdrop() {
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={styles.skyTop} />
          <stop offset="1" className={styles.skyBottom} />
        </linearGradient>
      </defs>
      <rect width={sceneSize.width} height={sceneSize.ground} fill="url(#sky)" />
      <circle cx={110} cy={74} r={30} className={styles.sun} />
      {clouds.map((cloud) => (
        <g key={cloud.tile} className={cloud.className}>
          <Sprite
            tile={cloud.tile}
            x={cloud.x}
            y={cloud.y}
            width={cloud.width}
            height={cloud.width * 0.55}
          />
        </g>
      ))}
      <g className={styles.skyline}>
        {skyline.map(([x, y, width, height]) => (
          <rect key={x} x={x} y={y} width={width} height={height} rx={3} />
        ))}
      </g>
    </g>
  );
}

export function Scene() {
  const { game, shop, selectShop, scene } = useGame();
  const narrow = useNarrow();
  const placements = placeShops(game.stage.id, game.shops);
  const neighbours = placeNeighbours(placements);
  const current = placements.find((item) => item.shop.id === shop.id) ?? placements[0];
  const deliveries = scene.filter((event) => event.kind === "purchase" || event.kind === "rule");
  const night = scene.some((event) => event.kind === "day");
  const multiple = placements.length > 1;
  const queue = Math.min(shop.queue, uiConfig.maxQueueShown);
  const stockLeft = shop.stock.reduce((sum, item) => sum + item.qty, 0);

  return (
    <section className={styles.scene} aria-label="Улица">
      <div className={styles.badges}>
        <span className={styles.badge}>
          День {game.day}, {weekday(game.day)}
        </span>
        <span className={styles.badge}>В очереди {shop.queue}</span>
        <span className={styles.badge}>На полках {units(stockLeft)}</span>
      </div>
      <svg
        className={styles.svg}
        viewBox={
          narrow
            ? narrowView(current)
            : `0 0 ${String(sceneSize.width)} ${String(sceneSize.height)}`
        }
        role="img"
        aria-label={`${shop.name}: на полках ${units(stockLeft)}, в очереди ${String(shop.queue)} покупателей`}
      >
        <Backdrop />
        {neighbours.map((place, index) => (
          <Neighbour key={place.x} place={place} index={index} />
        ))}
        <Street />
        {bushes.map((x) => (
          <Sprite
            key={x}
            tile="bush"
            x={x}
            y={sceneSize.ground - 26}
            width={34}
            height={34}
            className={styles.bush}
          />
        ))}
        {placements.map((placement) => (
          <g
            key={placement.shop.id}
            role={multiple ? "button" : undefined}
            tabIndex={multiple ? 0 : undefined}
            aria-label={multiple ? `Выбрать точку ${placement.shop.name}` : undefined}
            className={multiple ? styles.pickable : undefined}
            onClick={() => {
              selectShop(placement.shop.id);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                selectShop(placement.shop.id);
              }
            }}
          >
            <Storefront
              placement={placement}
              stage={game.stage.id}
              selected={placement.shop.id === shop.id}
              multiple={multiple}
              headquarters={placement.index === 0}
            />
          </g>
        ))}
        {lamps
          .filter((x) =>
            [...placements, ...neighbours].every(
              (place) => x < place.x - sceneSize.gap || x > place.x + place.width + sceneSize.gap,
            ),
          )
          .map((x) => (
            <Lamp key={x} x={x} />
          ))}
        <Queue door={current.door} count={queue} />
        <Walkers events={scene} placements={placements} />
        {deliveries.slice(0, 1).map((event) => {
          const place = placements.find((item) => item.shop.id === event.shopId) ?? current;
          return <Truck key={event.id} target={place.door + 40} />;
        })}
        <Floaters events={scene} placements={placements} />
        {night ? (
          <rect width={sceneSize.width} height={sceneSize.height} className={styles.night} />
        ) : null}
      </svg>
    </section>
  );
}
