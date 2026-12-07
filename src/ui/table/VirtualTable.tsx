"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { PageDto } from "~/modules/api";
import { uiConfig } from "~/modules/config";
import { useNarrow } from "~/ui/game";
import { Button } from "~/ui/kit";

import styles from "./table.module.css";

export type Column<T> = {
  readonly key: string;
  readonly title: string;
  readonly width: string;
  readonly align?: "start" | "end";
  readonly narrow?: boolean;
  readonly render: (row: T) => ReactNode;
};

type VirtualTableProps<T> = {
  readonly label: string;
  readonly columns: readonly Column<T>[];
  readonly queryKey: string;
  readonly load: (cursor: string | null) => Promise<PageDto<T>>;
  readonly rowKey: (row: T) => string | number;
  readonly empty: string;
  readonly onOpen?: (row: T) => void;
};

type Failure = { readonly request: string; readonly message: string };

function cardHeight(columns: number): number {
  return (
    uiConfig.narrowCardPadding +
    Math.ceil(columns / uiConfig.narrowCardColumns) * uiConfig.narrowCardLine
  );
}

type Loaded<T> = {
  readonly key: string;
  readonly rows: readonly T[];
  readonly cursor: string | null;
  readonly done: boolean;
};

export function VirtualTable<T>({
  label,
  columns,
  queryKey,
  load,
  rowKey,
  empty,
  onOpen,
}: VirtualTableProps<T>) {
  const narrow = useNarrow();
  const visibleColumns = narrow ? columns.filter((column) => column.narrow !== false) : columns;
  const rowHeight = narrow ? cardHeight(visibleColumns.length) : uiConfig.rowHeight;
  const viewport = useRef<HTMLDivElement>(null);
  const inFlight = useRef<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded<T>>({ key: "", rows: [], cursor: null, done: false });
  const [failure, setFailure] = useState<Failure | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(rowHeight * uiConfig.overscanRows * 4);
  const template = visibleColumns.map((column) => column.width).join(" ");
  const fresh = loaded.key === queryKey;
  const rows = fresh ? loaded.rows : [];
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - uiConfig.overscanRows);
  const end = Math.ceil((scrollTop + height) / rowHeight) + uiConfig.overscanRows;
  const visible = rows.slice(start, end);
  const wantsMore = !fresh || (!loaded.done && end >= loaded.rows.length);
  const cursor = fresh ? loaded.cursor : null;
  const request = `${queryKey}#${cursor ?? ""}`;
  const failed = failure?.request === request ? failure.message : null;

  useEffect(() => {
    const element = viewport.current;
    if (element === null) {
      return;
    }
    const observer = new ResizeObserver(() => {
      setHeight(element.clientHeight);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!fresh) {
      viewport.current?.scrollTo({ top: 0 });
    }
  }, [fresh]);

  useEffect(() => {
    if (!wantsMore || failed !== null || inFlight.current === request) {
      return;
    }
    inFlight.current = request;
    load(cursor)
      .then((page) => {
        if (inFlight.current !== request) {
          return;
        }
        inFlight.current = null;
        setLoaded((current) => ({
          key: queryKey,
          rows: [...(current.key === queryKey ? current.rows : []), ...page.items],
          cursor: page.nextCursor,
          done: page.nextCursor === null,
        }));
      })
      .catch((reason: unknown) => {
        if (inFlight.current !== request) {
          return;
        }
        inFlight.current = null;
        setFailure({
          request,
          message: reason instanceof Error ? reason.message : "Строки не загрузились",
        });
      });
  }, [wantsMore, failed, request, queryKey, cursor, load]);

  return (
    <div className={styles.table} role="table" aria-label={label} aria-rowcount={rows.length}>
      {narrow ? null : (
        <div className={styles.head} role="row" style={{ gridTemplateColumns: template }}>
          {visibleColumns.map((column) => (
            <span
              key={column.key}
              role="columnheader"
              className={column.align === "end" ? styles.end : undefined}
            >
              {column.title}
            </span>
          ))}
        </div>
      )}
      <div
        ref={viewport}
        className={styles.viewport}
        onScroll={(event) => {
          setScrollTop(event.currentTarget.scrollTop);
        }}
      >
        <div className={styles.body} style={{ height: rows.length * rowHeight }} role="rowgroup">
          {visible.map((row, offset) => {
            const index = start + offset;
            return (
              <div
                key={rowKey(row)}
                role="row"
                aria-rowindex={index + 1}
                tabIndex={onOpen === undefined ? undefined : 0}
                className={[
                  styles.row,
                  narrow ? styles.card : "",
                  onOpen === undefined ? "" : styles.clickable,
                ].join(" ")}
                style={{
                  top: index * rowHeight,
                  height: rowHeight,
                  gridTemplateColumns: narrow
                    ? `repeat(${String(uiConfig.narrowCardColumns)}, minmax(0, 1fr))`
                    : template,
                }}
                onClick={() => onOpen?.(row)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    onOpen?.(row);
                  }
                }}
              >
                {visibleColumns.map((column) => (
                  <span
                    key={column.key}
                    role="cell"
                    data-label={column.title}
                    className={column.align === "end" ? styles.end : undefined}
                  >
                    {column.render(row)}
                  </span>
                ))}
              </div>
            );
          })}
        </div>
        {rows.length === 0 && fresh ? <p className={styles.empty}>{empty}</p> : null}
      </div>
      {failed === null ? (
        <p className={styles.status} aria-live="polite">
          {!fresh
            ? "Загружаю..."
            : `Показано строк: ${String(rows.length)}${loaded.done ? "" : ", прокрутите вниз за следующими"}`}
        </p>
      ) : (
        <p className={styles.failure} role="alert">
          {failed}
          <Button
            variant="quiet"
            onClick={() => {
              setFailure(null);
            }}
          >
            Повторить
          </Button>
        </p>
      )}
    </div>
  );
}
