"use client";

import { useState, type ReactNode } from "react";

import { gameConfig, uiConfig } from "~/modules/config";
import { parseRubles } from "~/modules/money";
import { kopeckStep, money, units } from "~/ui/format";
import { useGame, useNarrow } from "~/ui/game";
import type { IconName } from "~/ui/icons";
import { Button, CommandButton, Dialog, Field, kit, Sheet, SheetSection } from "~/ui/kit";

import styles from "./actions.module.css";
import { PurchaseDialog } from "./PurchaseDialog";
import { useActions } from "./useActions";

type Open = "purchase" | "sell" | "generate" | "withdraw" | null;

type Command = {
  readonly label: string;
  readonly short: string;
  readonly icon: IconName;
  readonly badge?: number;
  readonly disabled?: boolean;
  readonly main?: boolean;
  readonly onClick: () => void;
};

type ActionPanelProps = { readonly menu: (close: () => void) => ReactNode };

function readInteger(value: string): number {
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : 0;
}

export function ActionPanel({ menu }: ActionPanelProps) {
  const { busy, shop, game } = useGame();
  const actions = useActions();
  const [open, setOpen] = useState<Open>(null);
  const [days, setDays] = useState(String(uiConfig.defaultGenerateDays));
  const [amount, setAmount] = useState("");
  const withdrawal = parseRubles(amount);
  const [sellProduct, setSellProduct] = useState(shop.stock[0]?.productId ?? "");
  const [sellQty, setSellQty] = useState("1");
  const narrow = useNarrow();
  const [menuOpen, setMenuOpen] = useState(false);
  const close = () => {
    setOpen(null);
  };
  const closeMenu = () => {
    setMenuOpen(false);
  };

  const commands: readonly Command[] = [
    {
      label: "Принять поставку",
      short: "Завоз",
      icon: "truck",
      main: true,
      onClick: () => {
        setOpen("purchase");
      },
    },
    {
      label: `Обслужить покупателя, в очереди ${String(shop.queue)}`,
      short: "Клиент",
      icon: "person",
      badge: shop.queue,
      main: true,
      disabled: shop.queue === 0,
      onClick: () => void actions.serve(),
    },
    {
      label: "Продать вручную",
      short: "Продать",
      icon: "hand",
      onClick: () => {
        setSellProduct(shop.stock[0]?.productId ?? "");
        setOpen("sell");
      },
    },
    {
      label: "Следующий день",
      short: "Ночь",
      icon: "moon",
      main: true,
      onClick: () => void actions.nextDay(),
    },
    {
      label: "Сгенерировать дни",
      short: "Дни",
      icon: "forward",
      onClick: () => {
        setOpen("generate");
      },
    },
    {
      label: "Забрать деньги",
      short: "Себе",
      icon: "piggy",
      onClick: () => {
        setOpen("withdraw");
      },
    },
  ];

  const button = (command: Command, before?: () => void) => (
    <CommandButton
      key={command.short}
      icon={command.icon}
      label={command.label}
      short={command.short}
      badge={command.badge}
      disabled={busy || command.disabled === true}
      onClick={() => {
        before?.();
        command.onClick();
      }}
    />
  );

  return (
    <section
      className={[styles.panel, narrow ? styles.compact : ""].join(" ")}
      aria-label="Действия"
    >
      {commands
        .filter((command) => !narrow || command.main === true)
        .map((command) => button(command))}
      {narrow ? (
        <CommandButton
          icon="menu"
          label="Меню"
          short="Меню"
          onClick={() => {
            setMenuOpen(true);
          }}
        />
      ) : null}
      {narrow && menuOpen ? (
        <Sheet title="Меню" hint="действия, места на улице и полки" icon="menu" onClose={closeMenu}>
          <SheetSection title="Касса и время">
            <div className={kit.sheetGrid}>
              {commands
                .filter((command) => command.main !== true)
                .map((command) => button(command, closeMenu))}
            </div>
          </SheetSection>
          {menu(closeMenu)}
        </Sheet>
      ) : null}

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
