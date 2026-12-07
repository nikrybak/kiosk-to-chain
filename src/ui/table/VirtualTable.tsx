"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { PageDto } from "~/modules/api";
import { uiConfig } from "~/modules/config";
import { useNarrow } from "~/ui/game";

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
  const rowHeight = narrow ? uiConfig.narrowRowHeight : uiConfig.rowHeight;
  const viewport = useRef<HTMLDivElement>(null);
  const inFlight = useRef<string | null>(null);
  const [loaded, setLoaded] = useState<Loaded<T>>({ key: "", rows: [], cursor: null, done: false });
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(rowHeight * uiConfig.overscanRows * 4);
  const visibleColumns = narrow ? columns.filter((column) => column.narrow !== false) : columns;
  const template = visibleColumns.map((column) => column.width).join(" ");
  const fresh = loaded.key === queryKey;
  const rows = fresh ? loaded.rows : [];
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - uiConfig.overscanRows);
  const end = Math.ceil((scrollTop + height) / rowHeight) + uiConfig.overscanRows;
  const visible = rows.slice(start, end);
  const wantsMore = !fresh || (!loaded.done && end >= loaded.rows.length);
  const cursor = fresh ? loaded.cursor : null;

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
    const request = `${queryKey}#${cursor ?? ""}`;
    if (!wantsMore || inFlight.current === request) {
      return;
    }
    inFlight.current = request;
    void load(cursor).then((page) => {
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
    });
  }, [wantsMore, queryKey, cursor, load]);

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
                  gridTemplateColumns: narrow ? undefined : template,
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
      <p className={styles.status} aria-live="polite">
        {!fresh
          ? "Загружаю..."
          : `Показано строк: ${String(rows.length)}${loaded.done ? "" : ", прокрутите вниз за следующими"}`}
      </p>
    </div>
  );
}
