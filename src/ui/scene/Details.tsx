import type { ReactNode } from "react";

import type { Box, Landmark, Part } from "./blueprint";
import { Sprite } from "./Facade";
import styles from "./scene.module.css";

type Look = (area: Box, part: Part) => ReactNode;

function stripes(area: Box, step: number, className: string): ReactNode {
  return Array.from({ length: Math.ceil(area.width / step) }, (_, index) => (
    <rect
      key={index}
      x={area.x + index * step}
      y={area.y}
      width={Math.min(step / 2, area.width - index * step)}
      height={area.height}
      className={className}
    />
  ));
}

function rungs(area: Box, step: number): ReactNode {
  return Array.from({ length: Math.floor(area.height / step) }, (_, index) => (
    <line
      key={index}
      x1={area.x}
      x2={area.x + area.width}
      y1={area.y + step * (index + 0.5)}
      y2={area.y + step * (index + 0.5)}
      className={styles.metalLine}
    />
  ));
}

const looks: Readonly<Record<string, Look>> = {
  crate: (area, part) => (
    <Sprite
      tile={part.id.endsWith("1") || part.id.endsWith("4") ? "boxItem" : "box"}
      {...area}
      className={styles.crate}
    />
  ),
  pallet: (area) => (
    <g>
      <rect {...area} className={styles.wood} />
      {[0.1, 0.45, 0.8].map((share) => (
        <rect
          key={share}
          x={area.x + area.width * share - 2}
          y={area.y + area.height / 2}
          width={6}
          height={area.height / 2}
          className={styles.woodDark}
        />
      ))}
    </g>
  ),
  dock: (area) => (
    <g>
      <rect {...area} className={styles.concrete} />
      {stripes({ ...area, height: 4 }, 12, styles.hazard)}
    </g>
  ),
  step: (area) => <rect {...area} rx={2} className={styles.concrete} />,
  mat: (area) => <rect {...area} rx={2} className={styles.mat} />,
  vent: (area) => (
    <g>
      <rect {...area} rx={2} className={styles.metal} />
      {rungs(area, area.height / 4)}
    </g>
  ),
  pipe: (area) => (
    <g>
      <rect {...area} className={styles.metal} />
      {Array.from({ length: Math.floor(area.height / 40) }, (_, index) => (
        <rect
          key={index}
          x={area.x - 1.5}
          y={area.y + 20 + index * 40}
          width={area.width + 3}
          height={4}
          className={styles.metalDark}
        />
      ))}
      <rect
        x={area.x - 4}
        y={area.y + area.height - 6}
        width={area.width + 8}
        height={6}
        rx={2}
        className={styles.metalDark}
      />
    </g>
  ),
  lamp: (area) => (
    <g>
      <ellipse
        cx={area.x + area.width / 2}
        cy={area.y + area.height + 10}
        rx={area.width * 1.6}
        ry={12}
        className={styles.glow}
      />
      <rect {...area} rx={3} className={styles.metalDark} />
      <rect
        x={area.x + 2}
        y={area.y + area.height - 4}
        width={area.width - 4}
        height={3}
        rx={1.5}
        className={styles.bulb}
      />
    </g>
  ),
  sill: (area) => <rect {...area} rx={1.5} className={styles.concrete} />,
  ac: (area) => (
    <g>
      <rect {...area} rx={3} className={styles.metal} />
      <circle
        cx={area.x + area.width * 0.32}
        cy={area.y + area.height / 2}
        r={area.height * 0.36}
        className={styles.metalDark}
      />
      {rungs({ ...area, x: area.x + area.width * 0.6, width: area.width * 0.32 }, area.height / 3)}
    </g>
  ),
  canopy: (area) => (
    <g>
      <path
        d={`M ${String(area.x)} ${String(area.y + area.height)} L ${String(area.x + 4)} ${String(area.y)} H ${String(area.x + area.width - 4)} L ${String(area.x + area.width)} ${String(area.y + area.height)} Z`}
        className={styles.canopy}
      />
      {stripes(area, 10, styles.canopyStripe)}
    </g>
  ),
  plant: (area) => (
    <g>
      <circle
        cx={area.x + area.width / 2}
        cy={area.y + area.height * 0.32}
        r={area.width * 0.42}
        className={styles.leafDark}
      />
      <circle
        cx={area.x + area.width * 0.32}
        cy={area.y + area.height * 0.42}
        r={area.width * 0.3}
        className={styles.leafLight}
      />
      <path
        d={`M ${String(area.x + area.width * 0.15)} ${String(area.y + area.height * 0.55)} H ${String(area.x + area.width * 0.85)} L ${String(area.x + area.width * 0.75)} ${String(area.y + area.height)} H ${String(area.x + area.width * 0.25)} Z`}
        className={styles.pot}
      />
    </g>
  ),
  rim: (area) => <rect {...area} rx={2} className={styles.rim} />,
  poster: (area, part) => (
    <g
      transform={`rotate(${part.id.endsWith("1") ? "3" : "-4"} ${String(area.x + area.width / 2)} ${String(area.y + area.height / 2)})`}
    >
      <rect {...area} rx={1.5} className={styles.poster} />
      {[0, 1, 2].map((line) => (
        <line
          key={line}
          x1={area.x + 4}
          x2={area.x + area.width - 4 - line * 5}
          y1={area.y + 8 + line * 7}
          y2={area.y + 8 + line * 7}
          className={styles.posterLine}
        />
      ))}
    </g>
  ),
  finial: (area) => (
    <g>
      <circle
        cx={area.x + area.width / 2}
        cy={area.y + area.height / 2}
        r={area.width}
        className={styles.glow}
      />
      <circle
        cx={area.x + area.width / 2}
        cy={area.y + area.height / 2}
        r={area.width / 2}
        className={styles.bulb}
      />
    </g>
  ),
  post: (area) => <rect {...area} className={styles.wood} />,
  "goal-post": (area) => <rect {...area} className={styles.wood} />,
  pole: (area) => (
    <g>
      <rect {...area} rx={2} className={styles.lampPost} />
      <rect
        x={area.x - 3}
        y={area.y + area.height - 8}
        width={area.width + 6}
        height={8}
        rx={2}
        className={styles.lampPost}
      />
    </g>
  ),
  streetlight: (area) => (
    <g>
      <path
        d={`M ${String(area.x + 2.5)} ${String(area.y + 12)} q 0 -10 14 -10 h ${String(area.width - 18)}`}
        className={styles.lampArm}
      />
      <rect
        x={area.x + area.width - 16}
        y={area.y}
        width={16}
        height={9}
        rx={3}
        className={styles.lampHead}
      />
      <rect
        x={area.x + area.width - 14}
        y={area.y + 8}
        width={12}
        height={4}
        rx={2}
        className={styles.lampLight}
      />
    </g>
  ),
  ladder: (area) => (
    <g>
      <line
        x1={area.x}
        x2={area.x}
        y1={area.y}
        y2={area.y + area.height}
        className={styles.metalLine}
      />
      <line
        x1={area.x + area.width}
        x2={area.x + area.width}
        y1={area.y}
        y2={area.y + area.height}
        className={styles.metalLine}
      />
      {rungs(area, 10)}
    </g>
  ),
  light: (area) => (
    <g>
      <path
        d={`M ${String(area.x + 2)} ${String(area.y + area.height)} L ${String(area.x - 10)} ${String(area.y + area.height + 60)} H ${String(area.x + area.width + 10)} L ${String(area.x + area.width - 2)} ${String(area.y + area.height)} Z`}
        className={styles.beam}
      />
      <rect {...area} rx={2} className={styles.metalDark} />
    </g>
  ),
  cone: (area) => (
    <g>
      <path
        d={`M ${String(area.x + area.width / 2)} ${String(area.y)} L ${String(area.x + area.width - 2)} ${String(area.y + area.height - 3)} H ${String(area.x + 2)} Z`}
        className={styles.cone}
      />
      <rect
        x={area.x + area.width * 0.28}
        y={area.y + area.height * 0.45}
        width={area.width * 0.44}
        height={3}
        className={styles.coneStripe}
      />
      <rect
        x={area.x}
        y={area.y + area.height - 3}
        width={area.width}
        height={3}
        rx={1}
        className={styles.cone}
      />
    </g>
  ),
  bricks: (area) => (
    <g>
      {Array.from({ length: Math.floor(area.height / 9) }, (_, line) =>
        Array.from({ length: 3 }, (_, index) => (
          <rect
            key={`${String(line)}-${String(index)}`}
            x={area.x + index * (area.width / 3) + (line % 2) * 4}
            y={area.y + area.height - (line + 1) * 9}
            width={area.width / 3 - 2}
            height={8}
            rx={1}
            className={styles.brick}
          />
        )),
      )}
    </g>
  ),
  fence: (area) => <Sprite tile="fenceLow" {...area} />,
  bench: (area) => (
    <g>
      <rect x={area.x} y={area.y} width={area.width} height={5} rx={2} className={styles.wood} />
      <rect
        x={area.x}
        y={area.y + area.height * 0.5}
        width={area.width}
        height={5}
        rx={2}
        className={styles.wood}
      />
      {[area.x + 4, area.x + area.width - 8].map((x) => (
        <rect
          key={x}
          x={x}
          y={area.y + 4}
          width={4}
          height={area.height - 4}
          className={styles.metalDark}
        />
      ))}
    </g>
  ),
  bin: (area) => (
    <g>
      <path
        d={`M ${String(area.x + 1)} ${String(area.y + 4)} H ${String(area.x + area.width - 1)} L ${String(area.x + area.width - 2.5)} ${String(area.y + area.height)} H ${String(area.x + 2.5)} Z`}
        className={styles.bin}
      />
      <rect
        x={area.x}
        y={area.y}
        width={area.width}
        height={4}
        rx={1.5}
        className={styles.metalDark}
      />
    </g>
  ),
  flowerbed: (area) => (
    <g>
      <rect {...area} rx={4} className={styles.concrete} />
      <rect
        x={area.x + 3}
        y={area.y + 3}
        width={area.width - 6}
        height={area.height - 5}
        rx={3}
        className={styles.soil}
      />
    </g>
  ),
  bulbs: (area) => (
    <g>
      <path
        d={`M ${String(area.x)} ${String(area.y)} Q ${String(area.x + area.width / 2)} ${String(area.y + area.height * 1.6)} ${String(area.x + area.width)} ${String(area.y)}`}
        className={styles.wire}
      />
      {Array.from({ length: 9 }, (_, index) => {
        const share = (index + 0.5) / 9;
        const sag = 1 - (2 * share - 1) ** 2;
        return (
          <circle
            key={index}
            cx={area.x + area.width * share}
            cy={area.y + area.height * 0.8 * sag + 2}
            r={2.6}
            className={index % 2 === 0 ? styles.bulb : styles.bulbWarm}
          />
        );
      })}
    </g>
  ),
  clipboard: (area) => <rect {...area} rx={2} className={styles.clipboard} />,
  clock: (area) => <Sprite tile="clock" {...area} />,
};

export function lookOf(id: string): string {
  return id.replace(/-(?:\d+|left|right|top|bottom)$/u, "");
}

export function Details({
  landmark,
  only,
}: Readonly<{ landmark: Landmark; only?: readonly string[] }>) {
  return (
    <g>
      {landmark.parts
        .filter((item) => only === undefined || only.includes(lookOf(item.id)))
        .map((item) => {
          const look = (looks as Partial<Record<string, Look>>)[lookOf(item.id)];
          return look === undefined ? null : <g key={item.id}>{look(item.box, item)}</g>;
        })}
    </g>
  );
}
