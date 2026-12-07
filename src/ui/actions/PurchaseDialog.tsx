"use client";

import { useState } from "react";

import { money, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Dialog, kit } from "~/ui/kit";

import styles from "./actions.module.css";
import { useActions } from "./useActions";

type PurchaseDialogProps = { readonly open: boolean; readonly onClose: () => void };

export function PurchaseDialog({ open, onClose }: PurchaseDialogProps) {
  const { shop, game, busy } = useGame();
  const actions = useActions();
  const [quantities, setQuantities] = useState<Readonly<Record<string, string>>>({});
  const lines = shop.stock
    .map((item) => ({ item, qty: Number(quantities[item.productId] ?? "0") }))
    .filter(({ qty }) => Number.isSafeInteger(qty) && qty > 0);
  const total = lines.reduce((sum, { item, qty }) => sum + item.unitCost * qty, 0);
  const short = total > game.network.cash;
  const close = () => {
    setQuantities({});
    onClose();
  };

  return (
    <Dialog
      open={open}
      title={`Поставка в "${shop.name}"`}
      onClose={close}
      actions={
        <>
          <Button
            variant="quiet"
            onClick={() => {
              void actions.suggest().then((suggestion) => {
                setQuantities(
                  Object.fromEntries(
                    suggestion.items.map((item) => [item.productId, String(item.qty)]),
                  ),
                );
              });
            }}
          >
            По прогнозу спроса
          </Button>
          <Button onClick={close}>Отмена</Button>
          <Button
            variant="primary"
            type="submit"
            disabled={busy || lines.length === 0}
            onClick={() => {
              const items = lines.map(({ item, qty }) => ({ productId: item.productId, qty }));
              close();
              void actions.buy(items);
            }}
          >
            Заказать на {money(total)}
          </Button>
        </>
      }
    >
      <ul className={styles.order}>
        {shop.stock.map((item) => (
          <li key={item.productId} className={styles.orderRow}>
            <span className={styles.swatch} style={{ background: item.color }} aria-hidden />
            <span className={styles.orderName}>
              <span>{item.name}</span>
              <span className={styles.orderMeta}>
                {money(item.unitCost)} за шт, на складе {units(item.qty)} из {item.capacity}
              </span>
            </span>
            <input
              className={[kit.input, styles.qty].join(" ")}
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              aria-label={`Заказать: ${item.name}`}
              value={quantities[item.productId] ?? ""}
              placeholder="0"
              onChange={(event) => {
                setQuantities((current) => ({ ...current, [item.productId]: event.target.value }));
              }}
            />
          </li>
        ))}
      </ul>
      <div className={[styles.total, short ? styles.short : ""].join(" ")} role="status">
        <span>Сумма заказа {money(total)}</span>
        <span>В кассе {money(game.network.cash)}</span>
      </div>
      {short ? (
        <p className={kit.hint}>
          Денег не хватает на {money(total - game.network.cash)}. Такой заказ не пройдёт: уменьшите
          партию, продайте остатки или не забирайте деньги себе
        </p>
      ) : null}
    </Dialog>
  );
}
