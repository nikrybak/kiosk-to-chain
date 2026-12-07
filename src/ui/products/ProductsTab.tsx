"use client";

import { useCallback, useState } from "react";

import type { PageDto, ProductDto } from "~/modules/api";
import { uiConfig } from "~/modules/config";
import { stockFilters, type StockFilter } from "~/modules/inventory";
import { kopecks, parseRubles, toRubles } from "~/modules/money";
import { api, queryString } from "~/ui/api";
import { beforeAfter, kopeckStep, money, units } from "~/ui/format";
import { useGame } from "~/ui/game";
import { Button, Chips, Dialog, Field } from "~/ui/kit";
import { panel } from "~/ui/panel";
import { useDebounced, VirtualTable, type Column } from "~/ui/table";

const filterLabels: Readonly<Record<StockFilter, string>> = {
  all: "Все",
  low: "Мало",
  out: "Нет на складе",
};

export function ProductsTab() {
  const { game, revision, run, busy } = useGame();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StockFilter>("all");
  const [shopId, setShopId] = useState<string>("all");
  const [editing, setEditing] = useState<ProductDto | null>(null);
  const [price, setPrice] = useState("");
  const typedPrice = parseRubles(price);
  const query = useDebounced(search);
  const multiple = game.shops.length > 1;
  const shopName = (id: number) => game.shops.find((shop) => shop.id === id)?.name ?? "";

  const load = useCallback(
    (cursor: string | null) =>
      api.get<PageDto<ProductDto>>(
        `/products${queryString({ search: query, filter, shopId: shopId === "all" ? null : shopId, cursor })}`,
      ),
    [query, filter, shopId],
  );

  const columns: readonly Column<ProductDto>[] = [
    {
      key: "name",
      title: "Товар",
      width: "minmax(10rem, 2fr)",
      render: (row) => (
        <span className={panel.name}>
          <span className={panel.swatch} style={{ background: row.color }} aria-hidden />
          {row.name}
        </span>
      ),
    },
    ...(multiple
      ? [
          {
            key: "shop",
            title: "Точка",
            width: "minmax(7rem, 1fr)",
            render: (row: ProductDto) => shopName(row.shopId),
          },
        ]
      : []),
    {
      key: "qty",
      title: "Остаток",
      width: "7rem",
      align: "end",
      render: (row) => `${String(row.qty)} из ${String(row.capacity)}`,
    },
    { key: "price", title: "Цена", width: "6rem", align: "end", render: (row) => money(row.price) },
    {
      key: "unitCost",
      title: "Закупка",
      width: "6rem",
      align: "end",
      narrow: false,
      render: (row) => money(row.unitCost),
    },
    {
      key: "avgCost",
      title: "Себестоимость",
      width: "7.5rem",
      align: "end",
      render: (row) => money(row.avgCost),
    },
    {
      key: "sold",
      title: "Продано сегодня",
      width: "8rem",
      align: "end",
      narrow: false,
      render: (row) => units(row.soldToday),
    },
    {
      key: "lost",
      title: "Не хватило сегодня",
      width: "9rem",
      align: "end",
      narrow: false,
      render: (row) => units(row.lostToday),
    },
  ];

  return (
    <div className={panel.page}>
      <h2 className={panel.heading}>Товары</h2>
      <p className={panel.lead}>
        Цена и остаток каждого товара в каждой точке. Себестоимость - средняя цена закупки того, что
        лежит на складе. Нажмите на строку, чтобы поменять цену
      </p>
      <div className={panel.toolbar}>
        <div className={panel.search}>
          <Field
            label="Поиск по названию"
            type="search"
            maxLength={uiConfig.maxSearchLength}
            value={search}
            placeholder="например, вода"
            onChange={(event) => {
              setSearch(event.target.value);
            }}
          />
        </div>
        <Chips
          label="Фильтр остатка"
          options={stockFilters.map((value) => ({ value, label: filterLabels[value] }))}
          selected={[filter]}
          onToggle={setFilter}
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
      </div>
      <VirtualTable
        label="Товары"
        columns={columns}
        queryKey={`${query}|${filter}|${shopId}|${String(revision)}`}
        load={load}
        rowKey={(row) => `${String(row.shopId)}:${row.productId}`}
        empty="Ничего не нашлось. Сбросьте поиск или фильтр"
        onOpen={(row) => {
          setEditing(row);
          setPrice(String(toRubles(kopecks(row.price))));
        }}
      />
      <Dialog
        open={editing !== null}
        title={`Цена: ${editing?.name ?? ""}`}
        onClose={() => {
          setEditing(null);
        }}
        actions={
          <>
            <Button
              onClick={() => {
                setEditing(null);
              }}
            >
              Отмена
            </Button>
            <Button
              variant="primary"
              type="submit"
              disabled={busy || typedPrice === null || typedPrice < 1}
              onClick={() => {
                const target = editing;
                setEditing(null);
                if (target === null || typedPrice === null) {
                  return;
                }
                void run(
                  () =>
                    api.patch<ProductDto>("/products", {
                      shopId: target.shopId,
                      productId: target.productId,
                      price: typedPrice,
                    }),
                  (item) => ({
                    toast: {
                      tone: "info",
                      title: "Цена изменена",
                      lines: [
                        beforeAfter(item.name, money(target.price), money(item.price)),
                        "Дороже - меньше покупателей выберут этот товар, дешевле - больше",
                      ],
                    },
                    scene: [],
                  }),
                );
              }}
            >
              Сохранить цену
            </Button>
          </>
        }
      >
        <Field
          label="Цена за штуку, ₽"
          type="number"
          min={kopeckStep}
          step={kopeckStep}
          inputMode="decimal"
          value={price}
          onChange={(event) => {
            setPrice(event.target.value);
          }}
          hint={
            editing === null
              ? undefined
              : `Обычная цена ${money(editing.basePrice)}, закупка ${money(editing.unitCost)}`
          }
        />
      </Dialog>
    </div>
  );
}
