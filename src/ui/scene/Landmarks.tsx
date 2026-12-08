import type { KeyboardEvent, ReactNode } from "react";

import type { DemandDto } from "~/modules/api";

import { partOf, partsOf, type Box, type Landmark, type Part } from "./blueprint";
import { Details } from "./Details";
import { Facade, Sprite } from "./Facade";
import { Person } from "./People";
import type { Place, PlaceId } from "./places";
import styles from "./scene.module.css";

type Open = (place: PlaceId) => void;

export function Pickable({
  place,
  onOpen,
  children,
}: Readonly<{ place: Place; onOpen: Open; children: ReactNode }>) {
  const open = () => {
    onOpen(place.id);
  };
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={`${place.title}: ${place.hint}`}
      className={styles.place}
      onClick={open}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      }}
    >
      {children}
    </g>
  );
}

function middle(area: Box): number {
  return area.x + area.width / 2;
}

export function Plate({ part }: Readonly<{ part: Part }>) {
  const { box } = part;
  return (
    <g className={styles.placeSign}>
      <rect {...box} rx={5} className={styles.signPlate} />
      <rect
        x={box.x + 3}
        y={box.y + 3}
        width={box.width - 6}
        height={box.height - 6}
        rx={3}
        className={styles.signInset}
      />
      {[box.x + 6, box.x + box.width - 6].map((x) => (
        <circle key={x} cx={x} cy={box.y + box.height / 2} r={1.6} className={styles.bolt} />
      ))}
      <text
        x={middle(box)}
        y={box.y + box.height * 0.7}
        textAnchor="middle"
        className={styles.signText}
        style={{ fontSize: `${String(part.fontSize)}px` }}
      >
        {part.text}
      </text>
    </g>
  );
}

function Label({ part, className }: Readonly<{ part: Part; className: string }>) {
  const { box } = part;
  return (
    <text
      x={middle(box)}
      y={box.y + box.height * 0.75}
      textAnchor="middle"
      className={className}
      style={{ fontSize: `${String(part.fontSize)}px` }}
    >
      {part.text}
    </text>
  );
}

function RollerDoor({ box }: Readonly<{ box: Box }>) {
  const slats = Math.floor(box.height / 8);
  return (
    <g>
      <rect
        x={box.x - 3}
        y={box.y - 4}
        width={box.width + 6}
        height={box.height + 4}
        rx={2}
        className={styles.doorFrame}
      />
      <rect {...box} className={styles.rollerDoor} />
      {Array.from({ length: slats }, (_, index) => (
        <line
          key={index}
          x1={box.x}
          x2={box.x + box.width}
          y1={box.y + 8 * (index + 1)}
          y2={box.y + 8 * (index + 1)}
          className={styles.rollerSlat}
        />
      ))}
      <rect
        x={middle(box) - 8}
        y={box.y + box.height - 10}
        width={16}
        height={4}
        rx={2}
        className={styles.metalDark}
      />
    </g>
  );
}

export function Warehouse({ landmark }: Readonly<{ landmark: Landmark }>) {
  const { building } = landmark;
  if (building === null) {
    return null;
  }
  return (
    <g>
      <Facade place={building} wall="Dark" roof="Grey" seed={21}>
        {partsOf(landmark, "window-").map((item) => (
          <Sprite key={item.id} tile="windowLowCheckered" {...item.box} />
        ))}
        <Details landmark={landmark} only={["vent", "pipe"]} />
        <RollerDoor box={partOf(landmark, "door").box} />
        <Details landmark={landmark} only={["lamp"]} />
      </Facade>
      <Details landmark={landmark} only={["dock", "pallet", "crate"]} />
      <Plate part={partOf(landmark, "sign")} />
    </g>
  );
}

const chartPad = 7;

function Chalkboard({ box, results }: Readonly<{ box: Box; results: readonly number[] }>) {
  const peak = Math.max(1, ...results.map((value) => Math.abs(value)));
  const zero = box.y + box.height / 2 + 4;
  const half = box.height / 2 - chartPad - 6;
  const band = (box.width - chartPad * 2) / Math.max(results.length, 1);
  return (
    <g>
      <rect {...box} rx={4} className={styles.chartGlass} />
      <text x={middle(box)} y={box.y + 13} textAnchor="middle" className={styles.chalkText}>
        {results.length === 0 ? "итоги появятся" : "итоги дней"}
      </text>
      <line
        x1={box.x + chartPad}
        x2={box.x + box.width - chartPad}
        y1={zero}
        y2={zero}
        className={styles.chartZero}
      />
      {results.map((value, index) => {
        const height = (Math.abs(value) / peak) * half;
        return (
          <rect
            key={index}
            x={box.x + chartPad + band * index + band * 0.2}
            y={value >= 0 ? zero - height : zero}
            width={band * 0.6}
            height={Math.max(height, 1)}
            className={value >= 0 ? styles.chartGain : styles.chartLoss}
          />
        );
      })}
    </g>
  );
}

function DoorSprites({ box, tile }: Readonly<{ box: Box; tile: number }>) {
  const top = tile * 0.5;
  return (
    <g>
      <Sprite tile="doorTop" x={box.x} y={box.y} width={box.width} height={top} />
      <Sprite
        tile="doorKnob"
        x={box.x}
        y={box.y + top - 1}
        width={box.width}
        height={box.height - top + 1}
      />
    </g>
  );
}

export function Office({
  landmark,
  results,
}: Readonly<{ landmark: Landmark; results: readonly number[] }>) {
  const { building } = landmark;
  if (building === null) {
    return null;
  }
  return (
    <g>
      <Details landmark={landmark} only={["clock"]} />
      <Facade place={building} wall="Beige" roof="Red" seed={5}>
        {partsOf(landmark, "window-").map((item) => (
          <Sprite key={item.id} tile="window" {...item.box} className={styles.window} />
        ))}
        <Details landmark={landmark} only={["sill", "ac", "canopy"]} />
        <Chalkboard box={partOf(landmark, "chart").box} results={results} />
        <DoorSprites box={partOf(landmark, "door").box} tile={building.tile} />
      </Facade>
      <Details landmark={landmark} only={["plant", "step"]} />
      <Plate part={partOf(landmark, "sign")} />
    </g>
  );
}

export function NoticeColumn({
  landmark,
  records,
}: Readonly<{ landmark: Landmark; records: number }>) {
  const body = partOf(landmark, "column-body").box;
  const dome = partOf(landmark, "dome").box;
  const badge = partOf(landmark, "badge").box;
  return (
    <g>
      <rect {...body} className={styles.columnBody} />
      {[0.2, 0.5, 0.8].map((share) => (
        <line
          key={share}
          x1={body.x + body.width * share}
          x2={body.x + body.width * share}
          y1={body.y}
          y2={body.y + body.height}
          className={styles.columnFlute}
        />
      ))}
      <path
        d={`M ${String(dome.x)} ${String(dome.y + dome.height)} Q ${String(middle(dome))} ${String(dome.y - dome.height * 0.6)} ${String(dome.x + dome.width)} ${String(dome.y + dome.height)} Z`}
        className={styles.columnDome}
      />
      <Details landmark={landmark} />
      <Plate part={partOf(landmark, "sign")} />
      <g className={styles.counterBadge}>
        <circle cx={middle(badge)} cy={badge.y + badge.height / 2} r={badge.width / 2} />
        <text x={middle(badge)} y={badge.y + badge.height / 2 + 4} textAnchor="middle">
          {records > 999 ? "999+" : records}
        </text>
      </g>
    </g>
  );
}

export function Billboard({
  landmark,
  demand,
}: Readonly<{ landmark: Landmark; demand: readonly DemandDto[] }>) {
  const board = partOf(landmark, "board").box;
  const chart = partOf(landmark, "chart").box;
  const peak = Math.max(1, ...demand.flatMap((item) => [item.base, item.demand]));
  const band = chart.width / Math.max(demand.length, 1);
  const bottom = chart.y + chart.height;
  return (
    <g>
      <Details landmark={landmark} only={["post", "ladder"]} />
      <rect {...board} rx={6} className={styles.billboardFrame} />
      {[board.x + 5, board.x + board.width - 5].flatMap((x) =>
        [board.y + 5, board.y + board.height - 5].map((y) => (
          <circle key={`${String(x)}-${String(y)}`} cx={x} cy={y} r={2} className={styles.bolt} />
        )),
      )}
      <rect {...chart} rx={3} className={styles.billboardInner} />
      <Label part={partOf(landmark, "title")} className={styles.billboardTitle} />
      {demand.map((item, index) => {
        const height = (item.demand / peak) * (chart.height - 6);
        const base = bottom - (item.base / peak) * (chart.height - 6);
        const x = chart.x + band * index + band * 0.18;
        return (
          <g key={item.productId}>
            <rect
              x={x}
              y={bottom - height}
              width={band * 0.64}
              height={height}
              rx={1.5}
              className={item.demand >= item.base ? styles.demandUp : styles.demandDown}
            />
            <line
              x1={x - 2}
              x2={x + band * 0.64 + 2}
              y1={base}
              y2={base}
              className={styles.demandBase}
            />
          </g>
        );
      })}
      <Details landmark={landmark} only={["light"]} />
      <Plate part={partOf(landmark, "sign")} />
    </g>
  );
}

function Crane({ landmark }: Readonly<{ landmark: Landmark }>) {
  const mast = partOf(landmark, "mast").box;
  const jib = partOf(landmark, "jib").box;
  const weight = partOf(landmark, "weight").box;
  const cab = partOf(landmark, "cab").box;
  const hook = partOf(landmark, "hook").box;
  const cable = hook.height - 24;
  return (
    <g className={styles.crane}>
      <rect {...mast} className={styles.craneSteel} />
      {Array.from({ length: Math.floor(mast.height / 26) }, (_, index) => (
        <line
          key={index}
          x1={mast.x}
          x2={mast.x + mast.width}
          y1={mast.y + index * 26}
          y2={mast.y + (index + 1) * 26}
          className={styles.craneLattice}
        />
      ))}
      <rect {...jib} className={styles.craneSteel} />
      {Array.from({ length: Math.floor(jib.width / 16) }, (_, index) => (
        <line
          key={index}
          x1={jib.x + index * 16}
          x2={jib.x + (index + 1) * 16}
          y1={jib.y}
          y2={jib.y + jib.height}
          className={styles.craneLattice}
        />
      ))}
      <rect {...weight} className={styles.craneWeight} />
      <rect {...cab} rx={2} className={styles.craneCab} />
      <rect
        x={cab.x + 3}
        y={cab.y + 3}
        width={cab.width - 6}
        height={cab.height / 2 - 2}
        className={styles.craneGlass}
      />
      <g className={styles.hook}>
        <line
          x1={middle(hook)}
          x2={middle(hook)}
          y1={hook.y}
          y2={hook.y + cable}
          className={styles.craneCable}
        />
        <Sprite tile="box" x={hook.x} y={hook.y + cable} width={hook.width} height={24} />
      </g>
    </g>
  );
}

export function Site({
  landmark,
  progress,
  ready,
}: Readonly<{ landmark: Landmark; progress: number; ready: boolean }>) {
  if (landmark.parts.some((item) => item.id === "flowerbed")) {
    return (
      <g>
        <Details landmark={landmark} />
        <Plate part={partOf(landmark, "sign")} />
      </g>
    );
  }
  const board = partOf(landmark, "goal-board").box;
  const bar = partOf(landmark, "progress").box;
  const badge = partOf(landmark, "ready").box;
  const percent = partOf(landmark, "percent");
  return (
    <g>
      <Crane landmark={landmark} />
      <Details landmark={landmark} only={["bricks", "goal-post"]} />
      <rect {...board} rx={6} className={styles.siteSign} />
      <Label part={partOf(landmark, "goal")} className={styles.siteGoal} />
      <rect {...bar} rx={bar.height / 2} className={styles.siteTrack} />
      <rect
        {...bar}
        width={bar.width * progress}
        rx={bar.height / 2}
        className={ready ? styles.siteReady : styles.siteFill}
      />
      <Label
        part={ready ? percent : { ...percent, text: `${String(Math.round(progress * 100))}%` }}
        className={styles.sitePercent}
      />
      <Details landmark={landmark} only={["fence", "cone"]} />
      {ready ? (
        <g className={styles.readyStar}>
          <circle cx={middle(badge)} cy={badge.y + badge.height / 2} r={badge.width / 2} />
          <text x={middle(badge)} y={badge.y + badge.height / 2 + 6} textAnchor="middle">
            !
          </text>
        </g>
      ) : null}
      <Plate part={partOf(landmark, "sign")} />
    </g>
  );
}

export function Manager({
  landmark,
  cheering,
}: Readonly<{ landmark: Landmark; cheering: boolean }>) {
  const person = partOf(landmark, "person").box;
  const bubble = partOf(landmark, "bubble");
  return (
    <g>
      <Person x={middle(person)} index={2} pose={cheering ? "cheer" : "idle"} facing="left" />
      <Details landmark={landmark} only={["clipboard"]} />
      <g className={styles.bubble}>
        <rect {...bubble.box} rx={bubble.box.height / 2} />
        <path
          d={`M ${String(middle(bubble.box) - 6)} ${String(bubble.box.y + bubble.box.height)} l 6 8 l 4 -8 Z`}
        />
        <Label part={bubble} className={styles.bubbleText} />
      </g>
    </g>
  );
}

export function StreetFurniture({ landmark }: Readonly<{ landmark: Landmark }>) {
  return <Details landmark={landmark} />;
}
