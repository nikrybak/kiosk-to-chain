"use client";

import { useGame } from "~/ui/game";
import { CommandButton, kit } from "~/ui/kit";
import { places, type PlaceId } from "~/ui/scene";

import styles from "./shell.module.css";

type PlaceBarProps = {
  readonly current: PlaceId | null;
  readonly onOpen: (place: PlaceId) => void;
  readonly grid?: boolean;
};

export function PlaceBar({ current, onOpen, grid = false }: PlaceBarProps) {
  const { game } = useGame();
  const ready = game.options.some((option) => option.ready);
  return (
    <nav className={grid ? kit.sheetGrid : styles.placeBar} aria-label="Места на улице">
      {places.map((place) => (
        <CommandButton
          key={place.id}
          id={`place-${place.id}`}
          icon={place.icon}
          label={place.title}
          short={place.short}
          badge={place.id === "growth" && ready ? "!" : undefined}
          aria-pressed={current === place.id}
          onClick={() => {
            onOpen(place.id);
          }}
        />
      ))}
    </nav>
  );
}
