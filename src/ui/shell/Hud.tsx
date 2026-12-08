"use client";

import { useState } from "react";

import { weekdayNames } from "~/modules/config";
import { api } from "~/ui/api";
import { money, signedMoney, signTone } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Icon, type IconName } from "~/ui/icons";
import { Button, Chips, Dialog, Meter } from "~/ui/kit";
import { goalName, progressOf, type PlaceId } from "~/ui/scene";

import styles from "./shell.module.css";

function weekday(day: number): string {
  return weekdayNames[(day - 1) % weekdayNames.length];
}

type Purse = {
  readonly icon: IconName;
  readonly label: string;
  readonly value: string;
  readonly testId?: string;
  readonly tone: string;
};

function NewGame() {
  const { game, run, busy } = useGame();
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.roundButton}
        aria-label="Новая игра"
        title="Новая игра"
        disabled={busy}
        onClick={() => {
          setConfirm(true);
        }}
      >
        <Icon name="restart" />
      </button>
      <Dialog
        open={confirm}
        title="Начать заново? Весь прогресс удалится"
        onClose={() => {
          setConfirm(false);
        }}
        actions={
          <>
            <Button
              onClick={() => {
                setConfirm(false);
              }}
            >
              Оставить игру
            </Button>
            <Button
              variant="danger"
              type="submit"
              onClick={() => {
                setConfirm(false);
                void run(
                  () => api.remove("/game"),
                  () => ({
                    toast: {
                      tone: "info",
                      title: "Новая игра началась",
                      lines: [
                        `В кассе ${money(game.startingCash)}, ларёк пустой: примите первую поставку`,
                      ],
                    },
                    scene: [],
                  }),
                );
              }}
            >
              Начать заново
            </Button>
          </>
        }
      >
        <p>Журнал операций, остатки, правила и параметры адаптации будут удалены без возврата</p>
      </Dialog>
    </>
  );
}

export function Hud({ onOpen }: Readonly<{ onOpen: (place: PlaceId) => void }>) {
  const { game, shop, selectShop } = useGame();
  const next = game.options.find((option) => option.kind === "stage") ?? game.options.at(0);
  const result = game.today.result;
  const purses: readonly Purse[] = [
    {
      icon: "coin",
      label: "Касса",
      value: money(game.network.cash),
      testId: "cash",
      tone: styles.cash,
    },
    {
      icon: "piggy",
      label: "Забрано себе",
      value: money(game.network.ownerTaken),
      testId: "owner-taken",
      tone: styles.owner,
    },
    {
      icon: "trend",
      label: "Результат за сегодня",
      value: signedMoney(result),
      testId: "today-result",
      tone: styles[signTone(result)],
    },
    {
      icon: "revenue",
      label: "Выручка за всё время",
      value: money(game.network.revenue),
      tone: styles.revenue,
    },
  ];

  return (
    <header className={styles.hud}>
      <div className={styles.plate}>
        <span className={styles.emblem} aria-hidden>
          <Icon name="star" size={28} />
        </span>
        <div>
          <h1 className={styles.title}>
            {game.stage.name}, день {game.day}
          </h1>
          <p className={styles.weekday}>{weekday(game.day)}</p>
        </div>
      </div>
      <dl className={styles.purses}>
        {purses.map((purse) => (
          <div
            key={purse.label}
            className={[styles.purse, purse.tone].join(" ")}
            title={purse.label}
          >
            <Icon name={purse.icon} size={26} />
            <dt>{purse.label}</dt>
            <dd data-testid={purse.testId}>{purse.value}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.hudRight}>
        <button
          type="button"
          className={[styles.quest, next?.ready === true ? styles.questReady : ""].join(" ")}
          onClick={() => {
            onOpen("growth");
          }}
        >
          {next === undefined ? (
            <span className={styles.questTitle}>Сеть открыта полностью</span>
          ) : (
            <>
              <span className={styles.questTitle}>
                {next.ready ? "Можно строить: " : "Цель: "}
                {goalName(next.title)}
              </span>
              <Meter
                have={progressOf(next.conditions)}
                need={1}
                label={`Прогресс: ${next.title}`}
              />
            </>
          )}
        </button>
        <NewGame />
      </div>
      {game.shops.length > 1 ? (
        <div className={styles.points}>
          <Chips
            label="Точка"
            options={game.shops.map((item) => ({ value: String(item.id), label: item.name }))}
            selected={[String(shop.id)]}
            onToggle={(value) => {
              selectShop(Number(value));
            }}
          />
        </div>
      ) : null}
    </header>
  );
}
