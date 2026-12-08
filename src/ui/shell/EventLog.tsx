"use client";

import { useState } from "react";

import { Feed } from "~/ui/feed";
import { useNarrow } from "~/ui/game";
import { Icon } from "~/ui/icons";

import styles from "./shell.module.css";

export function EventLog() {
  const narrow = useNarrow();
  const [choice, setChoice] = useState<boolean | null>(null);
  const open = choice ?? !narrow;
  return (
    <div className={[styles.log, open ? styles.logOpen : ""].join(" ")}>
      <button
        type="button"
        className={styles.logToggle}
        aria-expanded={open}
        onClick={() => {
          setChoice(!open);
        }}
      >
        <Icon name="scroll" size={20} />
        Что происходит
      </button>
      {open ? (
        <Feed
          title="Что происходит"
          compact
          empty="Здесь появятся итоги дня, ушедшие без покупки и срабатывания правил. Каждая поставка и продажа - в журнале на тумбе"
        />
      ) : null}
    </div>
  );
}
