"use client";

import { useEffect, useRef, useState } from "react";

import type { ReportDto } from "~/modules/api";
import { networkScope } from "~/modules/ledger";
import { money, signedMoney } from "~/ui/format";
import { Chips } from "~/ui/kit";

import styles from "./chart.module.css";

export const chartMeasures = ["result", "revenue", "cashEnd"] as const;

type Measure = (typeof chartMeasures)[number];

const measureLabels: Readonly<Record<Measure, string>> = {
  result: "Результат дня",
  revenue: "Выручка",
  cashEnd: "Деньги на конец дня",
};

const frame = {
  minWidth: 280,
  fullHeight: 240,
  compactHeight: 150,
  left: 72,
  right: 12,
  top: 14,
  bottom: 28,
} as const;
const maxBar = 22;
const maxDayLabels = 10;
const tickCount = 4;

function niceStep(span: number): number {
  const raw = span / tickCount;
  const power = 10 ** Math.floor(Math.log10(raw));
  const unit = raw / power;
  const nice = unit <= 1 ? 1 : unit <= 2 ? 2 : unit <= 5 ? 5 : 10;
  return nice * power;
}

function useWidth() {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState<number>(frame.minWidth * 2);
  useEffect(() => {
    const node = ref.current;
    if (node === null) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(frame.minWidth, Math.round(entry.contentRect.width)));
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { ref, width };
}

function scaleFor(values: readonly number[], height: number) {
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const step = niceStep(high - low || 100);
  const min = Math.floor(low / step) * step;
  const max = Math.ceil(high / step) * step || step;
  const plotHeight = height - frame.top - frame.bottom;
  const y = (value: number) => frame.top + ((max - value) / (max - min)) * plotHeight;
  const ticks = Array.from(
    { length: Math.round((max - min) / step) + 1 },
    (_, index) => min + index * step,
  );
  return { y, ticks };
}

type DailyChartProps = {
  readonly days: readonly ReportDto[];
  readonly compact?: boolean;
};

export function DailyChart({ days, compact = false }: DailyChartProps) {
  const [chosen, setChosen] = useState<Measure>("result");
  const network = days.every((day) => day.scope === networkScope);
  const measures = chartMeasures.filter((item) => network || item !== "cashEnd");
  const measure = measures.find((item) => item === chosen) ?? "result";
  const [hovered, setHovered] = useState<number | null>(null);
  const { ref, width } = useWidth();
  const values = days.map((day) => day[measure]);
  const height = compact ? frame.compactHeight : frame.fullHeight;
  const { y, ticks } = scaleFor(values, height);
  const plotWidth = width - frame.left - frame.right;
  const band = plotWidth / Math.max(1, days.length);
  const barWidth = Math.min(maxBar, band * 0.7);
  const center = (index: number) => frame.left + band * index + band / 2;
  const labelEvery = Math.ceil(days.length / maxDayLabels);
  const zero = y(0);
  const line = days
    .map(
      (day, index) =>
        `${index === 0 ? "M" : "L"} ${String(center(index))} ${String(y(day[measure]))}`,
    )
    .join(" ");
  const active = hovered === null ? null : days[hovered];

  return (
    <section className={styles.chart} aria-label="График по дням" ref={ref}>
      <div className={styles.head}>
        <h3 className={styles.title}>
          {measureLabels[measure]} {compact ? `за последние ${String(days.length)} дн.` : "по дням"}
        </h3>
        {compact ? null : (
          <Chips
            label="Что показать"
            options={measures.map((value) => ({ value, label: measureLabels[value] }))}
            selected={[measure]}
            onToggle={(value) => {
              setChosen(measures.find((item) => item === value) ?? measure);
            }}
          />
        )}
      </div>
      {days.length === 0 ? (
        <p className={styles.empty}>Дней в периоде нет</p>
      ) : (
        <div className={styles.plot}>
          <svg
            viewBox={`0 0 ${String(width)} ${String(height)}`}
            className={styles.svg}
            role="img"
            aria-label={`${measureLabels[measure]} за дни ${String(days[0].from)}-${String(days[days.length - 1].from)}`}
            onMouseLeave={() => {
              setHovered(null);
            }}
          >
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={frame.left}
                  x2={width - frame.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  className={tick === 0 ? styles.baseline : styles.grid}
                />
                <text x={frame.left - 8} y={y(tick) + 4} textAnchor="end" className={styles.axis}>
                  {money(tick)}
                </text>
              </g>
            ))}
            {measure === "cashEnd" ? (
              <path d={line} className={styles.line} />
            ) : (
              days.map((day, index) => {
                const value = day[measure];
                const top = Math.min(y(value), zero);
                return (
                  <rect
                    key={day.from}
                    x={center(index) - barWidth / 2}
                    y={top}
                    width={barWidth}
                    height={Math.max(1, Math.abs(y(value) - zero))}
                    rx={Math.min(3, barWidth / 3)}
                    className={
                      value < 0
                        ? styles.barLoss
                        : measure === "result"
                          ? styles.barGain
                          : styles.bar
                    }
                  />
                );
              })
            )}
            {days.map((day, index) =>
              index % labelEvery === 0 ? (
                <text
                  key={day.from}
                  x={center(index)}
                  y={height - 8}
                  textAnchor="middle"
                  className={styles.axis}
                >
                  {day.from}
                </text>
              ) : null,
            )}
            {hovered === null ? null : (
              <g className={styles.cursor}>
                <line
                  x1={center(hovered)}
                  x2={center(hovered)}
                  y1={frame.top}
                  y2={height - frame.bottom}
                />
                {measure === "cashEnd" ? (
                  <circle
                    cx={center(hovered)}
                    cy={y(values[hovered])}
                    r={5}
                    className={styles.dot}
                  />
                ) : null}
              </g>
            )}
            {days.map((day, index) => (
              <rect
                key={day.from}
                x={frame.left + band * index}
                y={frame.top}
                width={band}
                height={height - frame.top - frame.bottom}
                className={styles.hit}
                onMouseEnter={() => {
                  setHovered(index);
                }}
              />
            ))}
          </svg>
          {active === null || hovered === null ? null : (
            <div
              className={styles.tooltip}
              style={{
                left: `${String((center(hovered) / width) * 100)}%`,
              }}
            >
              <strong>День {active.from}</strong>
              <span>Выручка {money(active.revenue)}</span>
              <span>Себестоимость {money(active.cogs)}</span>
              <span>Аренда и зарплата {money(active.operatingExpenses)}</span>
              <span className={active.result < 0 ? styles.tipLoss : styles.tipGain}>
                Результат {signedMoney(active.result)}
              </span>
              {network ? <span>В кассе {money(active.cashEnd)}</span> : null}
            </div>
          )}
        </div>
      )}
      {measure === "result" && days.length > 0 ? (
        <p className={styles.note}>Столбик выше нуля - день в плюсе, ниже нуля - в минусе</p>
      ) : null}
      {compact || days.length === 0 ? null : (
        <details className={styles.table}>
          <summary>Таблица по дням</summary>
          <table>
            <thead>
              <tr>
                <th>День</th>
                <th>Выручка</th>
                <th>Себестоимость</th>
                <th>Аренда и зарплата</th>
                <th>Результат</th>
                {network ? <th>В кассе</th> : null}
              </tr>
            </thead>
            <tbody>
              {days.map((day) => (
                <tr key={day.from}>
                  <td>{day.from}</td>
                  <td>{money(day.revenue)}</td>
                  <td>{money(day.cogs)}</td>
                  <td>{money(day.operatingExpenses)}</td>
                  <td className={day.result < 0 ? styles.tipLoss : undefined}>
                    {signedMoney(day.result)}
                  </td>
                  {network ? <td>{money(day.cashEnd)}</td> : null}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
