"use client";

import { useState, type ReactNode } from "react";

import type { GameDto } from "~/modules/api";
import { ActionPanel } from "~/ui/actions";
import { AdaptationTab } from "~/ui/adaptation";
import { AutomationTab } from "~/ui/automation";
import { GameProvider, useGame, useNarrow } from "~/ui/game";
import { GrowthTab } from "~/ui/growth";
import { Sheet, SheetSection } from "~/ui/kit";
import { OperationsTab } from "~/ui/operations";
import { ProductsTab } from "~/ui/products";
import { ReportTab } from "~/ui/report";
import { placeOf, Scene, type PlaceId } from "~/ui/scene";

import { EventLog } from "./EventLog";
import { Hotbar } from "./Hotbar";
import { Hud } from "./Hud";
import { PlaceBar } from "./PlaceBar";
import styles from "./shell.module.css";
import { Toasts } from "./Toasts";

const rooms: Readonly<Record<PlaceId, () => ReactNode>> = {
  products: () => <ProductsTab />,
  operations: () => <OperationsTab />,
  report: () => <ReportTab />,
  automation: () => <AutomationTab />,
  adaptation: () => <AdaptationTab />,
  growth: () => <GrowthTab />,
};

function Bankrupt() {
  const { game } = useGame();
  const items = game.shops.flatMap((shop) => shop.stock);
  const stocked = items.some((item) => item.qty > 0);
  const cheapest = Math.min(...items.map((item) => item.unitCost));
  if (stocked || game.network.cash >= cheapest) {
    return null;
  }
  return (
    <p className={styles.bankrupt} role="alert">
      Касса пуста и полки пустые: закупиться не на что, а аренда копится долгом. Это банкротство.
      Начните новую игру кнопкой со стрелкой вверху и заведите у управляющего правило автозаказа
    </p>
  );
}

function Shell() {
  const [place, setPlace] = useState<PlaceId | null>(null);
  const { busy } = useGame();
  const narrow = useNarrow();
  const close = () => {
    setPlace(null);
  };
  const current = place === null ? null : placeOf(place);

  return (
    <div className={styles.app} aria-busy={busy}>
      <main className={styles.world}>
        <Scene onOpen={setPlace} />
        <Hud onOpen={setPlace} />
        <EventLog />
        <Bankrupt />
        {current === null ? null : (
          <Sheet title={current.title} hint={current.hint} icon={current.icon} onClose={close}>
            {rooms[current.id]()}
          </Sheet>
        )}
      </main>
      <footer className={styles.dock}>
        {narrow ? null : <Hotbar />}
        <div className={styles.commands}>
          <ActionPanel
            menu={(closeMenu) => (
              <>
                <SheetSection title="Места на улице">
                  <PlaceBar
                    current={place}
                    grid
                    onOpen={(id) => {
                      closeMenu();
                      setPlace(id);
                    }}
                  />
                </SheetSection>
                <SheetSection title="Полки">
                  <Hotbar wrap />
                </SheetSection>
              </>
            )}
          />
          {narrow ? null : <PlaceBar current={place} onOpen={setPlace} />}
        </div>
      </footer>
      <Toasts />
    </div>
  );
}

export function GameApp({ initial }: Readonly<{ initial: GameDto }>) {
  return (
    <GameProvider initial={initial}>
      <Shell />
    </GameProvider>
  );
}
