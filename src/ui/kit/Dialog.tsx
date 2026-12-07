"use client";

import { useEffect, useRef, type ReactNode } from "react";

import styles from "./kit.module.css";

type DialogProps = {
  readonly open: boolean;
  readonly title: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly actions: ReactNode;
};

export function Dialog({ open, title, onClose, children, actions }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog ref={ref} className={styles.dialog} aria-label={title} onClose={onClose}>
      {open ? (
        <form
          className={styles.dialogBody}
          method="dialog"
          onSubmit={(event) => {
            event.preventDefault();
          }}
        >
          <h2 className={styles.dialogTitle}>{title}</h2>
          {children}
          <div className={styles.dialogActions}>{actions}</div>
        </form>
      ) : null}
    </dialog>
  );
}
