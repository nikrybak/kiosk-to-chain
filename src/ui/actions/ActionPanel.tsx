"use client";

import { useState } from "react";

import { gameConfig, uiConfig } from "~/modules/config";
import { parseRubles } from "~/modules/money";
import { kopeckStep, money, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Dialog, Field, kit } from "~/ui/kit";

import styles from "./actions.module.css";
import { PurchaseDialog } from "./PurchaseDialog";
import { useActions } from "./useActions";

type Open = "purchase" | "sell" | "generate" | "withdraw" | null;

function readInteger(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function ActionPanel({ onExpand }: Readonly<{ onExpand: () => void }>) {
  const { busy, shop, game } = useGame();
  const actions = useActions();
  const [open, setOpen] = useState<Open>(null);
  const [days, setDays] = useState(String(uiConfig.defaultGenerateDays));
  const [amount, setAmount] = useState("");
  const withdrawal = parseRubles(amount);
  const [sellProduct, setSellProduct] = useState(shop.stock[0]?.productId ?? "");
  const [sellQty, setSellQty] = useState("1");
  const close = () => {
    setOpen(null);
  };
  const ready = game.options.some((option) => option.ready);

  return (
    <section className={styles.panel} aria-label="Действия">
      <Button
        variant="primary"
        disabled={busy}
        onClick={() => {
          setOpen("purchase");
        }}
      >
        Принять поставку
      </Button>
      <Button
        variant="primary"
        disabled={busy || shop.queue === 0}
        onClick={() => void actions.serve()}
      >
        Обслужить покупателя
        <span className={styles.count} aria-label={`в очереди ${String(shop.queue)}`}>
          {shop.queue}
        </span>
      </Button>
      <Button
        disabled={busy}
        onClick={() => {
          setSellProduct(shop.stock[0]?.productId ?? "");
          setOpen("sell");
        }}
      >
        Продать вручную
      </Button>
      <Button disabled={busy} onClick={() => void actions.nextDay()}>
        Следующий день
      </Button>
      <Button
        disabled={busy}
        onClick={() => {
          setOpen("generate");
        }}
      >
        Сгенерировать дни
      </Button>
      <Button
        disabled={busy}
        onClick={() => {
          setOpen("withdraw");
        }}
      >
        Забрать деньги
      </Button>
      <Button className={styles.wide} variant={ready ? "primary" : "secondary"} onClick={onExpand}>
        {ready ? "Расширить бизнес: можно!" : "Расширить бизнес"}
      </Button>

      <PurchaseDialog open={open === "purchase"} onClose={close} />

      <Dialog
        open={open === "sell"}
        title="Продать вручную"
        onClose={close}
        actions={
          <>
            <Button onClick={close}>Отмена</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || readInteger(sellQty) < 1}
              onClick={() => {
                close();
                void actions.sell(sellProduct, readInteger(sellQty));
              }}
            >
              Продать
            </Button>
          </>
        }
      >
        <label className={kit.field}>
          Товар
          <select
            className={styles.select}
            value={sellProduct}
            onChange={(event) => {
              setSellProduct(event.target.value);
            }}
          >
            {shop.stock.map((item) => (
              <option key={item.productId} value={item.productId}>
                {item.name} - {units(item.qty)} по {money(item.price)}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Количество"
          type="number"
          min={1}
          inputMode="numeric"
          value={sellQty}
          onChange={(event) => {
            setSellQty(event.target.value);
          }}
          hint="Продать можно только то, что лежит на складе"
        />
      </Dialog>

      <Dialog
        open={open === "generate"}
        title="Сгенерировать дни"
        onClose={close}
        actions={
          <>
            <Button onClick={close}>Отмена</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy}
              onClick={() => {
                close();
                void actions.generate(readInteger(days));
              }}
            >
              Сыграть дни
            </Button>
          </>
        }
      >
        <Field
          label="Сколько дней сыграть"
          type="number"
          min={1}
          max={gameConfig.maxGenerateDays}
          step={1}
          inputMode="numeric"
          value={days}
          onChange={(event) => {
            setDays(event.target.value);
          }}
          hint="Тот же код дня без пауз: покупатели, автозаказы, аренда и зарплата, обучение спроса"
        />
      </Dialog>

      <Dialog
        open={open === "withdraw"}
        title="Забрать деньги себе"
        onClose={close}
        actions={
          <>
            <Button onClick={close}>Отмена</Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || withdrawal === null || withdrawal < 1}
              onClick={() => {
                close();
                setAmount("");
                if (withdrawal !== null) {
                  void actions.withdraw(withdrawal);
                }
              }}
            >
              Забрать
            </Button>
          </>
        }
      >
        <Field
          label="Сумма, ₽"
          type="number"
          min={kopeckStep}
          step={kopeckStep}
          inputMode="decimal"
          value={amount}
          onChange={(event) => {
            setAmount(event.target.value);
          }}
          hint={`В кассе ${money(game.network.cash)}. Забранное не считается расходом и показывается отдельно`}
        />
      </Dialog>
    </section>
  );
}
