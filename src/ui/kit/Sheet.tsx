"use client";

import { useEffect, useRef, type ReactNode } from "react";

import { Icon, type IconName } from "~/ui/icons";

import styles from "./kit.module.css";

type SheetProps = {
  readonly title: string;
  readonly hint: string;
  readonly icon: IconName;
  readonly onClose: () => void;
  readonly children: ReactNode;
};

export function Sheet({ title, hint, icon, onClose, children }: SheetProps) {
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
  }, [title]);

  return (
    <div
      className={styles.veil}
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          onClose();
        }
      }}
    >
      <section className={styles.sheet} role="dialog" aria-label={title}>
        <header className={styles.sheetHead}>
          <span className={styles.sheetIcon} aria-hidden>
            <Icon name={icon} size={30} />
          </span>
          <div>
            <h2 className={styles.sheetTitle}>{title}</h2>
            <p className={styles.sheetHint}>{hint}</p>
          </div>
          <button
            ref={close}
            type="button"
            className={styles.sheetClose}
            aria-label="Закрыть окно"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className={styles.sheetBody}>{children}</div>
      </section>
    </div>
  );
}

export function SheetSection({
  title,
  children,
}: Readonly<{ title: string; children: ReactNode }>) {
  return (
    <section className={styles.sheetSection} aria-label={title}>
      <h3 className={styles.sheetSectionTitle}>{title}</h3>
      {children}
    </section>
  );
}
