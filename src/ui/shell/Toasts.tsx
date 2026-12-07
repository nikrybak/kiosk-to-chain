"use client";

import { useGame } from "~/ui/game";

import styles from "./shell.module.css";

export function Toasts() {
  const { toasts, dismiss } = useGame();
  return (
    <div className={styles.toasts} role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={[styles.toast, styles[`toast_${toast.tone}`]].join(" ")}>
          <div className={styles.toastHead}>
            <strong>{toast.title}</strong>
            <button
              type="button"
              className={styles.toastClose}
              aria-label="Закрыть"
              onClick={() => {
                dismiss(toast.id);
              }}
            >
              ×
            </button>
          </div>
          <ul className={styles.toastLines}>
            {toast.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
