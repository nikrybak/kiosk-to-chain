"use client";

import type { ConditionDto, ExpansionOptionDto } from "~/modules/api";
import { stageDefinitions, stageIds } from "~/modules/config";
import { useActions } from "~/ui/actions";
import { money } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Meter } from "~/ui/kit";
import { panel } from "~/ui/panel";

import styles from "./growth.module.css";

function amount(condition: ConditionDto, value: number): string {
  return condition.unit === "money" ? money(value) : String(value);
}

function Option({ option }: Readonly<{ option: ExpansionOptionDto }>) {
  const { busy } = useGame();
  const actions = useActions();
  const missing = option.conditions.filter((condition) => !condition.met);
  return (
    <section className={panel.card} aria-label={option.title}>
      <h3 className={styles.title}>{option.title}</h3>
      <p className={panel.muted}>
        Стоит {money(option.price)}: это вложение, в результат периода не входит
      </p>
      <ul className={styles.conditions}>
        {option.conditions.map((condition) => (
          <li key={condition.id}>
            <div className={styles.conditionHead}>
              <span>{condition.label}</span>
              <span className={condition.met ? panel.gain : undefined}>
                {amount(condition, condition.have)} / {amount(condition, condition.need)}
              </span>
            </div>
            <Meter have={condition.have} need={condition.need} label={condition.label} />
          </li>
        ))}
      </ul>
      <h4 className={styles.subtitle}>Что откроется</h4>
      <ul className={styles.openings}>
        {option.openings.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <Button
        variant="primary"
        disabled={busy || !option.ready}
        onClick={() => {
          void actions.expand(option.kind);
        }}
      >
        {option.ready ? option.title : "Условия ещё не выполнены"}
      </Button>
      {missing.length > 0 ? (
        <p className={panel.muted}>
          Не хватает:{" "}
          {missing
            .map(
              (condition) =>
                `${condition.label.toLowerCase()} ещё ${amount(condition, condition.need - condition.have)}`,
            )
            .join(", ")}
        </p>
      ) : null}
    </section>
  );
}

export function GrowthTab() {
  const { game } = useGame();
  const current = stageIds.indexOf(game.stage.id);
  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Развитие</h2>
      <ol className={styles.ladder} aria-label="Этапы">
        {stageIds.map((id, index) => (
          <li
            key={id}
            className={[
              styles.step,
              index < current ? styles.done : "",
              index === current ? styles.now : "",
            ].join(" ")}
          >
            <strong>{stageDefinitions[id].name}</strong>
            <span>
              склад {stageDefinitions[id].capacityPerProduct} шт, правил{" "}
              {stageDefinitions[id].maxRulesPerShop}, точек до {stageDefinitions[id].maxShops}
            </span>
          </li>
        ))}
      </ol>
      <p className={panel.lead}>
        Сейчас: {game.stage.name}. Аренда {money(game.stage.rentPerDay)} и зарплата{" "}
        {money(game.stage.salaryPerDay)} в день на точку
        {game.stage.supplierDiscountPercent > 0
          ? `, скидка поставщика ${String(game.stage.supplierDiscountPercent)}%`
          : ""}
        . Расширение даёт больше покупателей и товаров, но и расходы растут: проверяйте, хватит ли
        выручки
      </p>
      {game.options.length === 0 ? (
        <p className={panel.verdictOk}>Сеть открыта полностью: все точки работают</p>
      ) : (
        <div className={panel.grid}>
          {game.options.map((option) => (
            <Option key={option.kind} option={option} />
          ))}
        </div>
      )}
    </div>
  );
}
