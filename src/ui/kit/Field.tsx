import type { InputHTMLAttributes, ReactNode } from "react";

import styles from "./kit.module.css";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  readonly label: string;
  readonly hint?: ReactNode;
};

export function Field({ label, hint, className, ...rest }: FieldProps) {
  return (
    <label className={styles.field}>
      {label}
      <input className={[styles.input, className].filter(Boolean).join(" ")} {...rest} />
      {hint === undefined ? null : <span className={styles.hint}>{hint}</span>}
    </label>
  );
}
