import type { CSSProperties } from "react";

import { Sprite } from "./Facade";
import { sceneSize } from "./layout";
import styles from "./scene.module.css";

const crate = 30;

export function Truck({ target }: Readonly<{ target: number }>) {
  const y = sceneSize.height - 14;
  return (
    <g className={styles.truck} style={{ "--truck-x": `${String(target)}px` } as CSSProperties}>
      <g className={styles.truckBody}>
        <rect x={-176} y={y - 24} width={128} height={12} rx={3} className={styles.truckBed} />
        <Sprite tile="box" x={-170} y={y - 24 - crate} width={crate} height={crate} />
        <Sprite tile="boxItem" x={-138} y={y - 24 - crate} width={crate} height={crate} />
        <Sprite tile="box" x={-106} y={y - 24 - crate} width={crate} height={crate} />
        <Sprite tile="box" x={-154} y={y - 24 - crate * 2} width={crate} height={crate} />
        <path
          d={`M -50 ${String(y - 12)} V ${String(y - 52)} Q -50 ${String(y - 60)} -42 ${String(y - 60)} H -16 Q -6 ${String(y - 60)} -2 ${String(y - 48)} L 6 ${String(y - 30)} V ${String(y - 12)} Z`}
          className={styles.truckCab}
        />
        <path
          d={`M -40 ${String(y - 50)} H -16 L -8 ${String(y - 34)} H -40 Z`}
          className={styles.truckGlass}
        />
        <rect x={0} y={y - 26} width={6} height={6} rx={2} className={styles.headlight} />
        <rect x={-180} y={y - 14} width={186} height={6} rx={3} className={styles.truckFrame} />
      </g>
      {[-150, -24].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy={y - 4} r={12} className={styles.wheel} />
          <circle cx={cx} cy={y - 4} r={4.5} className={styles.hub} />
        </g>
      ))}
    </g>
  );
}
