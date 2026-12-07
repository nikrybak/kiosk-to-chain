"use client";

import { useEffect, useState } from "react";

import type { AdaptationDto, DemandDto } from "~/modules/api";
import { api, queryString } from "~/ui/api";
import { decimal, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Dialog } from "~/ui/kit";
import { panel } from "~/ui/panel";

import styles from "./adaptation.module.css";

function trend(item: DemandDto): { readonly label: string; readonly className: string } {
  const change = item.base === 0 ? 0 : (item.demand - item.base) / item.base;
  if (Math.abs(change) < 0.01) {
    return { label: "как в начале", className: panel.flat };
  }
  const percent = `${decimal(Math.round(Math.abs(change) * 100))}%`;
  return change > 0
    ? { label: `↑ выше базы на ${percent}`, className: panel.gain }
    : { label: `↓ ниже базы на ${percent}`, className: panel.loss };
}

function Bars({ item, scale }: Readonly<{ item: DemandDto; scale: number }>) {
  return (
    <div className={styles.bars} aria-hidden>
      <div className={styles.barBase} style={{ width: `${String((item.base / scale) * 100)}%` }} />
      <div className={styles.barNow} style={{ width: `${String((item.demand / scale) * 100)}%` }} />
    </div>
  );
}

export function AdaptationTab() {
  const { shop, run, busy, revision } = useGame();
  const [data, setData] = useState<AdaptationDto | null>(null);
  const [confirm, setConfirm] = useState(false);

  useEffect(() => {
    let active = true;
    void api.get<AdaptationDto>(`/adaptation${queryString({ shopId: shop.id })}`).then((next) => {
      if (active) {
        setData(next);
      }
    });
    return () => {
      active = false;
    };
  }, [shop.id, revision]);

  if (data === null) {
    return <p className={panel.muted}>Загружаю параметры адаптации...</p>;
  }
  const scale = Math.max(1, ...data.demand.flatMap((item) => [item.base, item.demand]));

  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Адаптация спроса: {shop.name}</h2>
      <p className={panel.lead}>
        Каждый вечер игра смотрит, сколько штук каждого товара покупатели хотели за день: продано
        плюс не хватило. Вес спроса сдвигается к этому числу: новый вес = вес +{" "}
        {decimal(data.alpha)} x (наблюдение - вес). Вес не уходит ниже {decimal(data.minFactor)} и
        выше {decimal(data.maxFactor)} от базы. Он решает, что выберут будущие покупатели и сколько
        закажет правило {'"по прогнозу"'}. Прошлые операции не меняются
      </p>
      <div className={panel.grid}>
        <section className={panel.card} aria-label="Веса спроса">
          <div className={styles.legend}>
            <span className={styles.legendBase}>база</span>
            <span className={styles.legendNow}>сейчас</span>
          </div>
          <ul className={styles.items}>
            {data.demand.map((item) => {
              const direction = trend(item);
              return (
                <li key={item.productId} className={styles.item}>
                  <div className={styles.itemHead}>
                    <strong>{item.name}</strong>
                    <span className={direction.className}>{direction.label}</span>
                  </div>
                  <Bars item={item} scale={scale} />
                  <p className={styles.numbers}>
                    База {decimal(item.base)} в день, сейчас {decimal(item.demand)}, наблюдений{" "}
                    {item.observations}
                  </p>
                  {item.recent.length > 0 ? (
                    <p className={styles.recent}>
                      {item.recent
                        .slice(0, 3)
                        .map(
                          (entry) =>
                            `день ${String(entry.day)}: хотели ${decimal(entry.observed)}, вес ${decimal(entry.before)} - ${decimal(entry.after)}`,
                        )
                        .join("; ")}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
        <section className={panel.card} aria-label="Как это меняет решения">
          <h3 className={styles.title}>Как это меняет решения</h3>
          {data.forecastRules.length === 0 ? (
            <p className={panel.muted}>
              Создайте правило {'"по прогнозу"'} на вкладке Автоматизация, и здесь появится, сколько
              оно закажет сейчас и сколько заказало бы с базовым спросом
            </p>
          ) : (
            <ul className={styles.examples}>
              {data.forecastRules.map((rule) => (
                <li key={rule.ruleId} data-testid="forecast-example">
                  Правило №{rule.ruleId} закажет до {units(rule.target)} вместо{" "}
                  {units(rule.baseTarget)}, потому что спрос на {`"${rule.productName}"`}{" "}
                  {rule.demand >= rule.base ? "вырос" : "упал"} с {decimal(rule.base)} до{" "}
                  {decimal(rule.demand)} в день
                </li>
              ))}
            </ul>
          )}
          <h3 className={styles.title}>Сброс</h3>
          <p className={panel.muted}>
            {data.lastResetDay === null
              ? "Адаптацию ещё не сбрасывали"
              : `Последний сброс в день ${String(data.lastResetDay)}`}
          </p>
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => {
              setConfirm(true);
            }}
          >
            Сбросить адаптацию
          </Button>
        </section>
      </div>
      <Dialog
        open={confirm}
        title="Сбросить веса спроса к базе?"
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
              Отмена
            </Button>
            <Button
              variant="danger"
              type="submit"
              onClick={() => {
                setConfirm(false);
                void run(
                  () => api.remove<{ params: number }>("/adaptation"),
                  (result) => ({
                    toast: {
                      tone: "info",
                      title: "Адаптация сброшена",
                      lines: [
                        `Весов вернулось к базе: ${String(result.params)}`,
                        "Журнал операций не изменился",
                      ],
                    },
                    scene: [],
                  }),
                );
              }}
            >
              Сбросить
            </Button>
          </>
        }
      >
        <p>Веса всех товаров во всех точках вернутся к базе. Проведённые операции не изменятся</p>
      </Dialog>
    </div>
  );
}
