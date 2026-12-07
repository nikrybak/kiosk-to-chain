"use client";

import { useEffect, useState } from "react";

import type { AdaptationDto, RuleDto } from "~/modules/api";
import type { TargetMode } from "~/modules/automation";
import { automationConfig } from "~/modules/config";
import { skipReasonLabels } from "~/modules/feed";
import { api, queryString } from "~/ui/api";
import { Feed } from "~/ui/feed";
import { units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Chips, Field, kit } from "~/ui/kit";
import { panel } from "~/ui/panel";

import styles from "./automation.module.css";

const modeLabels: Readonly<Record<TargetMode, string>> = {
  fixed: "Заказать до N шт",
  forecast: "По прогнозу спроса",
};

function describeRule(rule: RuleDto, forecast: number | undefined): string {
  const goal =
    rule.targetMode === "fixed"
      ? `заказать до ${units(rule.target)}`
      : `заказать запас на ${String(rule.coverDays)} дн. по прогнозу${forecast === undefined ? "" : `, сейчас это ${units(forecast)}`}`;
  return `Если остаток меньше ${units(rule.threshold)}, ${goal}`;
}

export function AutomationTab() {
  const { game, shop, run, busy, revision } = useGame();
  const [rules, setRules] = useState<readonly RuleDto[]>([]);
  const [targets, setTargets] = useState<ReadonlyMap<number, number>>(new Map());
  const [productId, setProductId] = useState(shop.stock[0]?.productId ?? "");
  const [threshold, setThreshold] = useState(String(automationConfig.defaultThreshold));
  const [target, setTarget] = useState(String(automationConfig.defaultTarget));
  const [coverDays, setCoverDays] = useState(String(automationConfig.defaultCoverDays));
  const [mode, setMode] = useState<TargetMode>("fixed");

  useEffect(() => {
    let active = true;
    void Promise.all([
      api.get<RuleDto[]>(`/rules${queryString({ shopId: shop.id })}`),
      api.get<AdaptationDto>(`/adaptation${queryString({ shopId: shop.id })}`),
    ]).then(([list, adaptation]) => {
      if (active) {
        setRules(list);
        setTargets(new Map(adaptation.forecastRules.map((item) => [item.ruleId, item.target])));
      }
    });
    return () => {
      active = false;
    };
  }, [shop.id, revision]);

  const limit = game.stage.maxRulesPerShop;
  const change = (rule: RuleDto, patch: Partial<RuleDto>, title: string) =>
    run(
      () => api.patch<RuleDto>("/rules", { id: rule.id, ...patch }),
      () => ({
        toast: { tone: "rule", title, lines: [`Правило №${String(rule.id)}: ${rule.productName}`] },
        scene: [],
      }),
    );

  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Автоматизация</h2>
      <p className={panel.lead}>
        Правило проверяется в начале дня и после каждой продажи. Если денег не хватает, заказ не
        проходит: правило пропускает срабатывание и пробует снова на следующей проверке
      </p>
      <div className={panel.grid}>
        <section className={panel.card} aria-label="Новое правило">
          <h3 className={styles.title}>
            Новое правило для {`"${shop.name}"`}: {rules.length} из {limit}
          </h3>
          <label className={kit.field}>
            Товар
            <select
              className={kit.input}
              value={productId}
              onChange={(event) => {
                setProductId(event.target.value);
              }}
            >
              {shop.stock.map((item) => (
                <option key={item.productId} value={item.productId}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <Field
            label="Если остаток меньше, шт"
            type="number"
            min={automationConfig.minThreshold}
            step={1}
            value={threshold}
            onChange={(event) => {
              setThreshold(event.target.value);
            }}
          />
          <Chips
            label="Сколько заказать"
            options={(["fixed", "forecast"] as const).map((value) => ({
              value,
              label: modeLabels[value],
            }))}
            selected={[mode]}
            onToggle={setMode}
          />
          {mode === "fixed" ? (
            <Field
              label="Заказать до, шт"
              type="number"
              min={1}
              step={1}
              value={target}
              onChange={(event) => {
                setTarget(event.target.value);
              }}
              hint={`Не больше склада: ${units(game.stage.capacityPerProduct)}`}
            />
          ) : (
            <Field
              label="Запас на сколько дней"
              type="number"
              min={1}
              step={1}
              max={automationConfig.maxCoverDays}
              value={coverDays}
              onChange={(event) => {
                setCoverDays(event.target.value);
              }}
              hint="Цель = прогноз спроса в день из адаптации x дни"
            />
          )}
          <Button
            variant="primary"
            disabled={busy || rules.length >= limit}
            onClick={() => {
              void run(
                () =>
                  api.post<RuleDto>("/rules", {
                    shopId: shop.id,
                    productId,
                    threshold: Number(threshold),
                    targetMode: mode,
                    target:
                      mode === "fixed"
                        ? Number(target)
                        : Math.max(Number(target), Number(threshold) + 1),
                    coverDays: Number(coverDays),
                    enabled: true,
                  }),
                (rule) => ({
                  toast: {
                    tone: "rule",
                    title: "Правило создано",
                    lines: [`${rule.productName}: ${describeRule(rule, undefined)}`],
                  },
                  scene: [],
                }),
              );
            }}
          >
            Создать правило
          </Button>
          {rules.length >= limit ? (
            <p className={panel.muted}>Это предел этапа. Расширьте бизнес или удалите правило</p>
          ) : null}
        </section>
        <section className={panel.card} aria-label="Правила">
          <h3 className={styles.title}>Правила точки</h3>
          {rules.length === 0 ? (
            <p className={panel.muted}>
              Правил пока нет. Создайте первое: например, {'"меньше 5 - заказать до 20"'}
            </p>
          ) : (
            <ul className={styles.rules}>
              {rules.map((rule) => (
                <li
                  key={rule.id}
                  className={[styles.rule, rule.enabled ? "" : styles.off].join(" ")}
                >
                  <div className={styles.ruleHead}>
                    <strong>
                      №{rule.id}. {rule.productName}
                    </strong>
                    <span className={styles.state}>{rule.enabled ? "включено" : "выключено"}</span>
                  </div>
                  <p className={styles.ruleText}>{describeRule(rule, targets.get(rule.id))}</p>
                  <p className={panel.muted}>
                    Сработало {rule.firedCount} раз, пропусков {rule.skippedCount}
                    {rule.lastSkipReason === null
                      ? ""
                      : `, последний пропуск в день ${String(rule.lastSkipDay)}: ${skipReasonLabels[rule.lastSkipReason]}`}
                  </p>
                  <div className={styles.ruleActions}>
                    <Button
                      variant="quiet"
                      disabled={busy}
                      onClick={() => {
                        void change(
                          rule,
                          { enabled: !rule.enabled },
                          rule.enabled ? "Правило выключено" : "Правило включено",
                        );
                      }}
                    >
                      {rule.enabled ? "Выключить" : "Включить"}
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={busy}
                      onClick={() => {
                        void change(
                          rule,
                          { targetMode: rule.targetMode === "fixed" ? "forecast" : "fixed" },
                          "Режим цели изменён",
                        );
                      }}
                    >
                      {rule.targetMode === "fixed" ? "Считать по прогнозу" : "Фиксированная цель"}
                    </Button>
                    <Button
                      variant="quiet"
                      disabled={busy}
                      onClick={() => {
                        void run(
                          () => api.remove(`/rules${queryString({ id: rule.id })}`),
                          () => ({
                            toast: {
                              tone: "info",
                              title: "Правило удалено",
                              lines: [rule.productName],
                            },
                            scene: [],
                          }),
                        );
                      }}
                    >
                      Удалить
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className={panel.card}>
          <Feed
            title="Журнал срабатываний"
            types={["rule_fired", "rule_skipped"]}
            empty="Правила ещё не срабатывали"
          />
          <p className={panel.muted}>
            Цель по прогнозу = прогноз спроса в день из адаптации x запас дней, с округлением вверх
          </p>
        </section>
      </div>
    </div>
  );
}
