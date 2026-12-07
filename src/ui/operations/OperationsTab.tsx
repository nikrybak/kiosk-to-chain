"use client";

import { useCallback, useMemo, useState } from "react";

import type { OperationDto, PageDto } from "~/modules/api";
import { gameConfig, uiConfig } from "~/modules/config";
import {
  operationSourceLabels,
  operationSources,
  operationTypeLabels,
  operationTypes,
  type OperationSource,
  type OperationType,
} from "~/modules/ledger";
import { api, queryString } from "~/ui/api";
import { money, signedMoney, signTone } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Chips, Field } from "~/ui/kit";
import { panel } from "~/ui/panel";
import { tableStyles, useDebounced, VirtualTable, type Column } from "~/ui/table";

import { OperationDialog } from "./OperationDialog";

function toggle<T>(list: readonly T[], value: T): readonly T[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function OperationsTab() {
  const { game, revision } = useGame();
  const [search, setSearch] = useState("");
  const [types, setTypes] = useState<readonly OperationType[]>([]);
  const [sources, setSources] = useState<readonly OperationSource[]>([]);
  const [shopId, setShopId] = useState("all");
  const [dayFrom, setDayFrom] = useState("");
  const [dayTo, setDayTo] = useState("");
  const [open, setOpen] = useState<OperationDto | null>(null);
  const query = useDebounced(search);
  const from = useDebounced(dayFrom);
  const to = useDebounced(dayTo);
  const multiple = game.shops.length > 1;
  const shopName = useCallback(
    (id: number) => game.shops.find((shop) => shop.id === id)?.name ?? `Точка ${String(id)}`,
    [game.shops],
  );
  const params = useMemo(
    () => ({
      search: query,
      type: types.join(","),
      source: sources.join(","),
      shopId: shopId === "all" ? null : shopId,
      dayFrom: from,
      dayTo: to,
    }),
    [query, types, sources, shopId, from, to],
  );
  const key = JSON.stringify(params);

  const load = useCallback(
    (cursor: string | null) =>
      api.get<PageDto<OperationDto>>(`/operations${queryString({ ...params, cursor })}`),
    [params],
  );

  const columns: readonly Column<OperationDto>[] = [
    { key: "id", title: "№", width: "4.5rem", render: (row) => row.id },
    { key: "day", title: "День", width: "4rem", align: "end", render: (row) => row.day },
    { key: "type", title: "Тип", width: "7rem", render: (row) => row.typeLabel },
    {
      key: "source",
      title: "Источник",
      width: "7.5rem",
      narrow: false,
      render: (row) => row.sourceLabel,
    },
    ...(multiple
      ? [
          {
            key: "shop",
            title: "Точка",
            width: "8rem",
            render: (row: OperationDto) => shopName(row.shopId),
          },
        ]
      : []),
    {
      key: "goods",
      title: "Товары",
      width: "minmax(9rem, 2fr)",
      render: (row) =>
        row.lines.length === 0
          ? "-"
          : row.lines.map((line) => `${line.name} ${String(line.qty)} шт`).join(", "),
    },
    {
      key: "amount",
      title: "Сумма",
      width: "7.5rem",
      align: "end",
      render: (row) => (
        <span className={tableStyles[signTone(row.amount)]}>{signedMoney(row.amount)}</span>
      ),
    },
    {
      key: "cash",
      title: "Деньги после",
      width: "8rem",
      align: "end",
      narrow: false,
      render: (row) => money(row.cashAfter),
    },
  ];

  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Журнал операций</h2>
      <p className={panel.lead}>
        Каждая поставка, продажа, расход и изъятие. Записи не меняются и не удаляются. Нажмите на
        строку, чтобы увидеть, как операция изменила остатки и деньги
      </p>
      <div className={panel.toolbar}>
        <div className={panel.search}>
          <Field
            label="Поиск по товару"
            type="search"
            maxLength={uiConfig.maxSearchLength}
            value={search}
            placeholder="например, хлеб"
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </div>
        <Field
          label="С дня"
          type="number"
          min={gameConfig.firstDay}
          step={1}
          inputMode="numeric"
          value={dayFrom}
          onChange={(event) => {
            setDayFrom(event.target.value);
          }}
        />
        <Field
          label="По день"
          type="number"
          min={gameConfig.firstDay}
          step={1}
          inputMode="numeric"
          value={dayTo}
          onChange={(event) => {
            setDayTo(event.target.value);
          }}
        />
      </div>
      <Chips
        label="Тип операции"
        options={operationTypes.map((value) => ({ value, label: operationTypeLabels[value] }))}
        selected={types}
        onToggle={(value) => {
          setTypes((current) => toggle(current, value));
        }}
      />
      <Chips
        label="Источник"
        options={operationSources.map((value) => ({ value, label: operationSourceLabels[value] }))}
        selected={sources}
        onToggle={(value) => {
          setSources((current) => toggle(current, value));
        }}
      />
      {multiple ? (
        <Chips
          label="Точка"
          options={[
            { value: "all", label: "Вся сеть" },
            ...game.shops.map((shop) => ({ value: String(shop.id), label: shop.name })),
          ]}
          selected={[shopId]}
          onToggle={setShopId}
        />
      ) : null}
      <VirtualTable
        label="Операции"
        columns={columns}
        queryKey={`${key}|${String(revision)}`}
        load={load}
        rowKey={(row) => row.id}
        empty="Операций нет. Измените фильтры или сыграйте день"
        onOpen={setOpen}
      />
      <OperationDialog
        operation={open}
        shopName={shopName}
        onClose={() => {
          setOpen(null);
        }}
      />
    </div>
  );
}
