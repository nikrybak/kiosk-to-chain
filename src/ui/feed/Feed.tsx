"use client";

import { useEffect, useState } from "react";

import type { FeedEntryDto, PageDto } from "~/modules/api";
import { uiConfig } from "~/modules/config";
import type { EventType } from "~/modules/events";
import { api, queryString } from "~/ui/api";
import { useGame } from "~/ui/game";

import styles from "./feed.module.css";

type FeedProps = {
  readonly title: string;
  readonly types?: readonly EventType[];
  readonly empty: string;
  readonly compact?: boolean;
};

export function Feed({ title, types = [], empty, compact = false }: FeedProps) {
  const { revision } = useGame();
  const [entries, setEntries] = useState<readonly FeedEntryDto[]>([]);
  const filter = types.join(",");

  useEffect(() => {
    let active = true;
    void api
      .get<PageDto<FeedEntryDto>>(
        `/events${queryString({ type: filter, limit: uiConfig.eventsLimit })}`,
      )
      .then((page) => {
        if (active) {
          setEntries(page.items);
        }
      });
    return () => {
      active = false;
    };
  }, [revision, filter]);

  return (
    <section className={[styles.feed, compact ? styles.compact : ""].join(" ")} aria-label={title}>
      {compact ? null : <h2 className={styles.title}>{title}</h2>}
      {entries.length === 0 ? (
        <p className={styles.empty}>{empty}</p>
      ) : (
        <ol className={styles.list}>
          {entries.map((entry) => (
            <li key={entry.id} className={[styles.entry, styles[entry.tone]].join(" ")}>
              <span className={styles.day}>день {entry.day}</span>
              <strong className={styles.entryTitle}>{entry.title}</strong>
              <span className={styles.text}>{entry.text}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
