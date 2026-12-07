"use client";

import { useState } from "react";

import { api } from "~/ui/api";
import { money, signedMoney, signTone } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Dialog, Meter } from "~/ui/kit";

import styles from "./shell.module.css";

function stageProgress(conditions: readonly { have: number; need: number }[]): number {
  return conditions.length === 0
    ? 1
    : Math.min(
        ...conditions.map((item) => (item.need <= 0 ? 1 : Math.min(1, item.have / item.need))),
      );
}

export function Header() {
  const { game, run, busy } = useGame();
  const [confirm, setConfirm] = useState(false);
  const next = game.options.find((option) => option.kind === "stage") ?? game.options.at(0);
  const result = game.today.result;

  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <span className={styles.logo} aria-hidden>
          ₽
        </span>
        <div>
          <h1 className={styles.title}>От ларька до торговой сети</h1>
          <p className={styles.stage}>
            {game.stage.name}, день {game.day}
          </p>
        </div>
      </div>
      <dl className={styles.kpis}>
        <div className={[styles.kpi, styles.cash].join(" ")}>
          <dt>Деньги магазина</dt>
          <dd data-testid="cash">{money(game.network.cash)}</dd>
        </div>
        <div className={[styles.kpi, styles.owner].join(" ")}>
          <dt>Забрано себе</dt>
          <dd data-testid="owner-taken">{money(game.network.ownerTaken)}</dd>
        </div>
        <div className={[styles.kpi, styles[signTone(result)]].join(" ")}>
          <dt>Результат за сегодня</dt>
          <dd data-testid="today-result">{signedMoney(result)}</dd>
        </div>
        <div className={styles.kpi}>
          <dt>Выручка за всё время</dt>
          <dd>{money(game.network.revenue)}</dd>
        </div>
      </dl>
      <div className={styles.progress}>
        {next === undefined ? (
          <p className={styles.progressLabel}>Сеть открыта полностью</p>
        ) : (
          <>
            <p className={styles.progressLabel}>
              {next.ready ? `Можно: ${next.title}` : `Цель: ${next.title}`}
            </p>
            <Meter
              have={stageProgress(next.conditions)}
              need={1}
              label={`Прогресс: ${next.title}`}
            />
          </>
        )}
        <Button
          variant="quiet"
          disabled={busy}
          onClick={() => {
            setConfirm(true);
          }}
        >
          Новая игра
        </Button>
      </div>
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
    </header>
  );
}
