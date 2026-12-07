"use client";

import { useState } from "react";

import type { GameDto } from "~/modules/api";
import { ActionPanel } from "~/ui/actions";
import { AdaptationTab } from "~/ui/adaptation";
import { AutomationTab } from "~/ui/automation";
import { RecentDays } from "~/ui/chart";
import { Feed } from "~/ui/feed";
import { GameProvider, useGame } from "~/ui/game";
import { GrowthTab } from "~/ui/growth";
import { OperationsTab } from "~/ui/operations";
import { ProductsTab } from "~/ui/products";
import { ReportTab } from "~/ui/report";
import { Scene } from "~/ui/scene";

import { Header } from "./Header";
import styles from "./shell.module.css";
import { ShopSwitcher } from "./ShopSwitcher";
import { tabs, type TabId } from "./tabs";
import { Toasts } from "./Toasts";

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
      Нажмите {'"Новая игра"'} вверху и заведите правило автозаказа, чтобы полки не пустели
    </p>
  );
}

function GameTab({ onExpand }: Readonly<{ onExpand: () => void }>) {
  return (
    <div className={styles.gameTab}>
      <Bankrupt />
      <div className={styles.stageColumn}>
        <Scene />
        <ShopSwitcher />
        <RecentDays />
      </div>
      <div className={styles.sideColumn}>
        <ActionPanel onExpand={onExpand} />
        <Feed
          title="Что происходит"
          empty={
            'Здесь появятся итоги дня, ушедшие без покупки и срабатывания правил. Закупки и продажи - во вкладке "Операции"'
          }
        />
      </div>
    </div>
  );
}

function Shell() {
  const [tab, setTab] = useState<TabId>("game");
  const { busy } = useGame();
  const goGrowth = () => {
    setTab("growth");
  };

  return (
    <div className={styles.app} aria-busy={busy}>
      <Header />
      <nav className={styles.tabs} aria-label="Разделы">
        <div className={styles.tabList} role="tablist">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="tab-panel"
              className={styles.tab}
              onClick={() => {
                setTab(item.id);
              }}
            >
              <span className={styles.tabLong}>{item.label}</span>
              <span className={styles.tabShort}>{item.short}</span>
            </button>
          ))}
        </div>
      </nav>
      <main className={styles.main} id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "game" ? <GameTab onExpand={goGrowth} /> : null}
        {tab === "products" ? <ProductsTab /> : null}
        {tab === "operations" ? <OperationsTab /> : null}
        {tab === "report" ? <ReportTab /> : null}
        {tab === "automation" ? <AutomationTab /> : null}
        {tab === "adaptation" ? <AdaptationTab /> : null}
        {tab === "growth" ? <GrowthTab /> : null}
      </main>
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
