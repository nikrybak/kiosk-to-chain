"use client";

import { money, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Chips } from "~/ui/kit";

import styles from "./shell.module.css";

export function ShopSwitcher() {
  const { game, shop, selectShop } = useGame();
  return (
    <div className={styles.shopInfo}>
      {game.shops.length > 1 ? (
        <Chips
          label="Точка"
          options={game.shops.map((item) => ({ value: String(item.id), label: item.name }))}
          selected={[String(shop.id)]}
          onToggle={(value) => {
            selectShop(Number(value));
          }}
        />
      ) : null}
      <ul className={styles.stockList} aria-label={`Остатки: ${shop.name}`}>
        {shop.stock.map((item) => (
          <li key={item.productId} className={item.qty === 0 ? styles.stockEmpty : undefined}>
            <span className={styles.stockSwatch} style={{ background: item.color }} aria-hidden />
            <span className={styles.stockName}>{item.name}</span>
            <span className={styles.stockQty}>{units(item.qty)}</span>
            <span className={styles.stockPrice}>{money(item.price)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
