"use client";

import { useRef, type CSSProperties, type PointerEvent } from "react";

import type { World, Zone } from "./layout";
import { places } from "./places";
import styles from "./scene.module.css";

export type View = { readonly left: number; readonly width: number };

type MinimapProps = {
  readonly world: World;
  readonly view: View;
  readonly shopId: number;
  readonly onJump: (center: number) => void;
};

function span(world: World, zone: Zone): CSSProperties {
  return {
    left: `${String((zone.x / world.width) * 100)}%`,
    width: `${String((zone.width / world.width) * 100)}%`,
  };
}

export function Minimap({ world, view, shopId, onJump }: MinimapProps) {
  const dragging = useRef(false);
  const jump = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onJump(((event.clientX - box.left) / box.width) * world.width);
  };
  return (
    <div
      className={styles.minimap}
      role="img"
      aria-label="Карта улицы: коснитесь, чтобы перейти к месту"
      onPointerDown={(event) => {
        dragging.current = true;
        event.currentTarget.setPointerCapture(event.pointerId);
        jump(event);
      }}
      onPointerMove={(event) => {
        if (dragging.current) {
          jump(event);
        }
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
    >
      {places
        .filter((place) => place.zone !== "shops")
        .map((place) => (
          <span
            key={place.id}
            className={styles.mapZone}
            style={span(world, world.zones[place.zone])}
          >
            {place.short}
          </span>
        ))}
      {world.placements.map((placement) => (
        <span
          key={placement.shop.id}
          className={placement.shop.id === shopId ? styles.mapShopActive : styles.mapShop}
          style={span(world, placement)}
        />
      ))}
      <span className={styles.mapView} style={span(world, { x: view.left, width: view.width })} />
    </div>
  );
}
