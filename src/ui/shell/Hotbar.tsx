"use client";

import { money, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { ProductIcon } from "~/ui/icons";

import styles from "./shell.module.css";

export function Hotbar({ wrap = false }: Readonly<{ wrap?: boolean }>) {
  const { shop } = useGame();
  return (
    <ul
      className={[styles.hotbar, wrap ? styles.hotbarWrap : ""].join(" ")}
      aria-label={`Остатки: ${shop.name}`}
    >
      {shop.stock.map((item) => {
        const share = item.capacity === 0 ? 0 : Math.min(1, item.qty / item.capacity);
        return (
          <li
            key={item.productId}
            className={[styles.slot, item.qty === 0 ? styles.slotEmpty : ""].join(" ")}
            title={`${item.name}: ${units(item.qty)} из ${String(item.capacity)}, цена ${money(item.price)}`}
          >
            <span className={styles.slotPrice}>{money(item.price)}</span>
            <ProductIcon productId={item.productId} color={item.color} size={34} />
            <span className={styles.slotName}>{item.name}</span>
            <span className={styles.slotQty}>{units(item.qty)}</span>
            <span className={styles.slotFill} style={{ width: `${String(share * 100)}%` }} />
          </li>
        );
      })}
    </ul>
  );
}
