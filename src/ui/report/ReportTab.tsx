"use client";

import { useEffect, useState } from "react";

import type { ReconciliationDto, ReportDto } from "~/modules/api";
import { gameConfig } from "~/modules/config";
import { networkScope } from "~/modules/ledger";
import { api, queryString } from "~/ui/api";
import { DailyChart } from "~/ui/chart";
import { money, signedMoney, signTone } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Chips, Field } from "~/ui/kit";
import { panel } from "~/ui/panel";
import { useDebounced } from "~/ui/table";

import styles from "./report.module.css";

type Line = { readonly label: string; readonly value: number; readonly total?: boolean };

function Formula({ lines }: Readonly<{ lines: readonly Line[] }>) {
  return (
    <dl className={styles.formula}>
      {lines.map((line) => (
        <div key={line.label} className={line.total === true ? styles.total : undefined}>
          <dt>{line.label}</dt>
          <dd className={panel[signTone(line.value)]}>{signedMoney(line.value)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Reconciliation() {
  const { notify, revision } = useGame();
  const [checked, setChecked] = useState<{ revision: number; report: ReconciliationDto } | null>(
    null,
  );
  const [checking, setChecking] = useState(false);
  const result = checked?.revision === revision ? checked.report : null;

  return (
    <section className={panel.card} aria-label="Сверка">
      <h3 className={styles.title}>Сверка итогов с записями</h3>
      <p className={panel.muted}>
        Пересчитывает всё заново по журналу операций и сравнивает с сохранёнными итогами, итогами
        каждого дня и остатками на складах
      </p>
      <Button
        className={styles.start}
        variant="primary"
        disabled={checking}
        onClick={() => {
          setChecking(true);
          api
            .post<ReconciliationDto>("/reconciliation")
            .then((report) => {
              setChecked({ revision, report });
              notify({
                tone: report.ok ? "gain" : "loss",
                title: report.ok ? "Итоги сходятся с записями" : "Найдены расхождения",
                lines: [
                  `Проверено операций ${String(report.operations)}, строк ${String(report.lines)}, дней ${String(report.days)}`,
                ],
              });
            })
            .catch((reason: unknown) => {
              notify({
                tone: "loss",
                title: "Сверка не запустилась",
                lines: [reason instanceof Error ? reason.message : "Сервер не ответил"],
              });
            })
            .finally(() => {
              setChecking(false);
            });
        }}
      >
        Сверить итоги с записями
      </Button>
      {result === null ? null : (
        <>
          <p
            className={result.ok ? panel.verdictOk : panel.verdictBad}
            data-testid="reconciliation-verdict"
          >
            {result.ok
              ? `Всё сходится: операций ${String(result.operations)}, строк товаров ${String(result.lines)}, дней ${String(result.days)}`
              : `Расхождений: ${String(result.mismatches.length)}`}
          </p>
          <div className={[panel.scroll, styles.checks].join(" ")}>
            <table className={panel.lines}>
              <thead>
                <tr>
                  <th>Показатель</th>
                  <th>Точка</th>
                  <th>По итогам</th>
                  <th>По записям</th>
                  <th>Расхождение</th>
                </tr>
              </thead>
              <tbody>
                {[...result.mismatches, ...result.rows.filter((row) => row.ok)].map(
                  (row, index) => {
                    const show = (value: number) =>
                      row.unit === "money" ? money(value) : String(value);
                    return (
                      <tr
                        key={`${row.metric}-${String(row.scope)}-${String(index)}`}
                        className={row.ok ? undefined : panel.loss}
                      >
                        <td>{row.metric}</td>
                        <td>{row.scope === networkScope ? "Сеть" : String(row.scope)}</td>
                        <td>{show(row.byTotals)}</td>
                        <td>{show(row.byRecords)}</td>
                        <td>{show(row.difference)}</td>
                      </tr>
                    );
                  },
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}

export function ReportTab() {
  const { game, revision } = useGame();
  const [scope, setScope] = useState(String(networkScope));
  const [from, setFrom] = useState(String(gameConfig.firstDay));
  const [to, setTo] = useState(String(game.day));
  const [report, setReport] = useState<ReportDto | null>(null);
  const [days, setDays] = useState<readonly ReportDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const debouncedFrom = useDebounced(from);
  const debouncedTo = useDebounced(to);

  useEffect(() => {
    let active = true;
    const query = queryString({ scope, from: debouncedFrom, to: debouncedTo });
    Promise.all([
      api.get<ReportDto>(`/reports${query}`),
      api.get<readonly ReportDto[]>(`/reports/daily${query}`),
    ])
      .then(([next, daily]) => {
        if (active) {
          setReport(next);
          setDays(daily);
          setError(null);
        }
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(reason instanceof Error ? reason.message : "Отчёт не построился");
        }
      });
    return () => {
      active = false;
    };
  }, [scope, debouncedFrom, debouncedTo, revision]);

  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Отчёт за период</h2>
      <p className={panel.lead}>
        Результат считается по накопленным итогам дней: итог на конец периода минус итог на конец
        дня перед ним. Деньги, которые вы забрали себе, в расходы не входят
      </p>
      <div className={panel.toolbar}>
        <Chips
          label="Чей отчёт"
          options={[
            { value: String(networkScope), label: "Вся сеть" },
            ...(game.shops.length > 1
              ? game.shops.map((shop) => ({ value: String(shop.id), label: shop.name }))
              : []),
          ]}
          selected={[scope]}
          onToggle={setScope}
        />
        <Field
          label="С дня"
          type="number"
          min={gameConfig.firstDay}
          step={1}
          value={from}
          onChange={(event) => {
            setFrom(event.target.value);
          }}
        />
        <Field
          label="По день"
          type="number"
          min={gameConfig.firstDay}
          step={1}
          value={to}
          onChange={(event) => {
            setTo(event.target.value);
          }}
        />
        <Button
          variant="quiet"
          onClick={() => {
            setFrom(String(gameConfig.firstDay));
            setTo(String(game.day));
          }}
        >
          Весь период
        </Button>
      </div>
      {error === null ? null : <p className={panel.verdictBad}>{error}</p>}
      {report === null ? null : <DailyChart days={days} />}
      {report === null ? null : (
        <div className={panel.grid}>
          <section className={panel.card} aria-label="Результат">
            <h3 className={styles.title}>
              Результат за дни {report.from}-{report.to}
            </h3>
            <Formula
              lines={[
                { label: "Выручка", value: report.revenue },
                { label: "Себестоимость проданного", value: -report.cogs },
                { label: "Валовая прибыль", value: report.grossProfit, total: true },
                { label: "Аренда", value: -report.rent },
                { label: "Зарплата", value: -report.salary },
                { label: "Результат за период", value: report.result, total: true },
              ]}
            />
            <p className={panel.muted}>
              Результат = выручка - себестоимость проданного - аренда - зарплата. Закупка сама по
              себе не расход: товар попадает в расход через себестоимость, когда его продали
            </p>
          </section>
          <section className={panel.card} aria-label="Не входит в результат">
            <h3 className={styles.title}>Не входит в результат</h3>
            <dl className={panel.facts}>
              <div>
                <dt>Закупки, движение запаса</dt>
                <dd>{money(report.purchases)}</dd>
              </div>
              <div>
                <dt>Расширение, вложение</dt>
                <dd>{money(report.expansion)}</dd>
              </div>
              <div>
                <dt>Забрано себе</dt>
                <dd className={panel.owner} data-testid="report-owner">
                  {money(report.ownerTaken)}
                </dd>
              </div>
              <div>
                <dt>Продаж</dt>
                <dd>{report.salesCount}</dd>
              </div>
            </dl>
            <h3 className={styles.title}>Движение денег магазина</h3>
            {report.scope === networkScope ? (
              <p className={panel.muted}>
                Деньги на начало {money(report.cashStart)}, на конец {money(report.cashEnd)}.
                Разница {signedMoney(report.cashFlow)} = выручка - закупки - аренда - зарплата -
                расширение - забрано себе
              </p>
            ) : (
              <p className={panel.muted}>
                Касса общая на всю сеть, поэтому у точки нет своего остатка. Денежный поток точки{" "}
                {signedMoney(report.cashFlow)} = выручка - закупки - аренда - зарплата - расширение
                - забрано себе
              </p>
            )}
            <p className={report.cashFlowMatches ? panel.verdictOk : panel.verdictBad}>
              {report.cashFlowMatches
                ? report.scope === networkScope
                  ? "Движение денег сходится с остатком кассы"
                  : "Денежный поток точки сходится с её операциями"
                : "Движение денег не сходится"}
            </p>
          </section>
        </div>
      )}
      <Reconciliation />
    </div>
  );
}
