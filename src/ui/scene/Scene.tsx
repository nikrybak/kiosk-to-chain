"use client";

import { useEffect, useRef, useState, type WheelEvent } from "react";

import { uiConfig } from "~/modules/config";
import { units } from "~/ui/format";
import { useGame, type SceneEvent } from "~/ui/game";

import { blueprint, maxCrates, type Landmark } from "./blueprint";
import { Sprite } from "./Facade";
import {
  Billboard,
  Manager,
  NoticeColumn,
  Office,
  Pickable,
  Site,
  StreetFurniture,
  Warehouse,
} from "./Landmarks";
import { sceneSize, worldLayout, type Placement } from "./layout";
import { Minimap } from "./Minimap";
import { Person, Queue } from "./People";
import { placeOf, type PlaceId } from "./places";
import { goalName, progressOf } from "./progress";
import styles from "./scene.module.css";
import { Storefront } from "./Storefront";
import { Truck } from "./Truck";
import { useDemand, useRecentDays } from "./useWorldData";
import { useWorldFit } from "./useWorldFit";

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

function placementOf(placements: readonly Placement[], shopId: number): Placement {
  return placements.find((item) => item.shop.id === shopId) ?? placements[0];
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
          const place = placementOf(placements, event.shopId);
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
          const place = placementOf(placements, event.shopId);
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
  { tile: "cloud1", share: 0.14, y: 70, width: 140, className: styles.cloudSlow },
  { tile: "cloud2", share: 0.45, y: 110, width: 120, className: styles.cloudFast },
  { tile: "cloud3", share: 0.78, y: 56, width: 130, className: styles.cloudSlow },
] as const;

const skylinePattern = [
  [10, 330, 80, 170],
  [96, 300, 64, 200],
  [250, 350, 70, 150],
  [600, 320, 96, 180],
  [712, 280, 70, 220],
  [800, 336, 60, 164],
  [880, 306, 76, 194],
] as const;

const skylineStep = 960;

function Street({ width }: Readonly<{ width: number }>) {
  const seams = Array.from({ length: Math.ceil(width / 48) }, (_, index) => index * 48);
  return (
    <g>
      <rect
        y={sceneSize.ground}
        width={width}
        height={sceneSize.feet + 16 - sceneSize.ground}
        className={styles.pavement}
      />
      {seams.map((x) => (
        <line
          key={x}
          x1={x}
          x2={x - 10}
          y1={sceneSize.ground}
          y2={sceneSize.feet + 16}
          className={styles.seam}
        />
      ))}
      <rect y={sceneSize.feet + 16} width={width} height={8} className={styles.curb} />
      <rect
        y={sceneSize.feet + 24}
        width={width}
        height={sceneSize.height - sceneSize.feet - 24}
        className={styles.road}
      />
      <line
        x1={0}
        x2={width}
        y1={sceneSize.roadLine}
        y2={sceneSize.roadLine}
        className={styles.roadLine}
      />
    </g>
  );
}

function Backdrop({ width }: Readonly<{ width: number }>) {
  const repeats = Array.from({ length: Math.ceil(width / skylineStep) }, (_, index) => index);
  return (
    <g>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={styles.skyTop} />
          <stop offset="1" className={styles.skyBottom} />
        </linearGradient>
      </defs>
      <rect width={width} height={sceneSize.ground} fill="url(#sky)" />
      <circle cx={width * 0.62} cy={96} r={34} className={styles.sun} />
      {clouds.map((cloud) => (
        <g key={cloud.tile} className={cloud.className}>
          <Sprite
            tile={cloud.tile}
            x={width * cloud.share}
            y={cloud.y}
            width={cloud.width}
            height={cloud.width * 0.55}
          />
        </g>
      ))}
      <g className={styles.skyline}>
        {repeats.flatMap((repeat) =>
          skylinePattern.map(([x, y, w, h]) => (
            <rect
              key={`${String(repeat)}-${String(x)}`}
              x={repeat * skylineStep + x}
              y={y}
              width={w}
              height={h}
              rx={3}
            />
          )),
        )}
      </g>
    </g>
  );
}

type SceneProps = { readonly onOpen: (place: PlaceId) => void };

export function Scene({ onOpen }: SceneProps) {
  const { game, shop, selectShop, scene } = useGame();
  const world = worldLayout(game.stage.id, game.shops);
  const { placements } = world;
  const { ref, scale, overflow, viewport } = useWorldFit(world.width);
  const [scrollLeft, setScrollLeft] = useState(0);
  const placed = useRef(false);
  const results = useRecentDays().map((day) => day.result);
  const demand = useDemand();
  const current = placementOf(placements, shop.id);
  const deliveries = scene.filter((event) => event.kind === "purchase" || event.kind === "rule");
  const night = scene.some((event) => event.kind === "day");
  const multiple = placements.length > 1;
  const queue = Math.min(shop.queue, uiConfig.maxQueueShown);
  const stocked = shop.stock.reduce((sum, item) => sum + item.qty, 0);
  const capacity = shop.stock.reduce((sum, item) => sum + item.capacity, 0);
  const next = game.options.find((option) => option.kind === "stage") ?? game.options.at(0);
  const focus = current.door;
  const landmarks = blueprint(world, {
    stage: game.stage.id,
    crates: capacity === 0 ? 0 : Math.ceil((stocked / capacity) * maxCrates),
    rules: shop.rules,
    goal: next === undefined ? null : goalName(next.title),
  });
  const landmark = (id: string): Landmark =>
    landmarks.find((item) => item.id === id) ?? landmarks[0];

  useEffect(() => {
    const element = ref.current;
    if (element === null || scale === null) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      element.scrollTo({
        left: focus * scale - element.clientWidth / 2,
        behavior: placed.current ? "smooth" : "instant",
      });
      placed.current = true;
    });
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [ref, scale, focus]);

  return (
    <div className={styles.stage}>
      <section
        className={styles.scene}
        aria-label="Улица"
        ref={ref}
        onScroll={(event) => {
          setScrollLeft(event.currentTarget.scrollLeft);
        }}
        onWheel={(event: WheelEvent) => {
          if (overflow && Math.abs(event.deltaY) > Math.abs(event.deltaX)) {
            event.currentTarget.scrollLeft += event.deltaY;
          }
        }}
      >
        <svg
          className={styles.svg}
          viewBox={`0 0 ${String(world.width)} ${String(sceneSize.height)}`}
          style={
            scale === null
              ? undefined
              : {
                  width: `${String(world.width * scale)}px`,
                  height: `${String(sceneSize.height * scale)}px`,
                }
          }
          role="group"
          aria-label={`${shop.name}: на полках ${units(stocked)}, в очереди ${String(shop.queue)} покупателей`}
        >
          <Backdrop width={world.width} />
          <Street width={world.width} />
          <Pickable place={placeOf("products")} onOpen={onOpen}>
            <Warehouse landmark={landmark("warehouse")} />
          </Pickable>
          <Pickable place={placeOf("report")} onOpen={onOpen}>
            <Office landmark={landmark("office")} results={results} />
          </Pickable>
          <Pickable place={placeOf("operations")} onOpen={onOpen}>
            <NoticeColumn landmark={landmark("column")} records={shop.totals.operationsCount} />
          </Pickable>
          <Pickable place={placeOf("adaptation")} onOpen={onOpen}>
            <Billboard landmark={landmark("billboard")} demand={demand} />
          </Pickable>
          <Pickable place={placeOf("growth")} onOpen={onOpen}>
            <Site
              landmark={landmark("site")}
              progress={next === undefined ? 1 : progressOf(next.conditions)}
              ready={next?.ready === true}
            />
          </Pickable>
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
                landmark={landmark(`shop-${String(placement.shop.id)}`)}
                stage={game.stage.id}
                selected={placement.shop.id === shop.id}
                multiple={multiple}
                headquarters={placement.index === 0}
              />
            </g>
          ))}
          <StreetFurniture landmark={landmark("street")} />
          <Queue door={current.door} count={queue} />
          {shop.queue > queue ? (
            <text
              x={current.door - 44 - queue * sceneSize.queueStep}
              y={sceneSize.feet - 30}
              textAnchor="middle"
              className={styles.queueMore}
            >
              +{shop.queue - queue}
            </text>
          ) : null}
          <Pickable place={placeOf("automation")} onOpen={onOpen}>
            <Manager
              landmark={landmark("manager")}
              cheering={scene.some((event) => event.kind === "rule")}
            />
          </Pickable>
          <Walkers events={scene} placements={placements} />
          {deliveries.slice(0, 1).map((event) => {
            const place = placementOf(placements, event.shopId);
            return <Truck key={event.id} target={place.door + 40} />;
          })}
          <Floaters events={scene} placements={placements} />
          {night ? (
            <rect width={world.width} height={sceneSize.height} className={styles.night} />
          ) : null}
        </svg>
      </section>
      {overflow && scale !== null ? (
        <Minimap
          world={world}
          view={{ left: scrollLeft / scale, width: viewport / scale }}
          shopId={shop.id}
          onJump={(center) => {
            const element = ref.current;
            element?.scrollTo({ left: center * scale - element.clientWidth / 2 });
          }}
        />
      ) : null}
    </div>
  );
}
