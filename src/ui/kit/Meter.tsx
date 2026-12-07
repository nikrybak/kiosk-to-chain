import styles from "./kit.module.css";

type MeterProps = { readonly have: number; readonly need: number; readonly label: string };

export function Meter({ have, need, label }: MeterProps) {
  const share = need <= 0 ? 1 : Math.min(1, Math.max(0, have / need));
  return (
    <div
      className={styles.meter}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
    >
      <div
        className={[styles.meterFill, share >= 1 ? styles.meterDone : ""].join(" ")}
        style={{ width: `${String(share * 100)}%` }}
      />
    </div>
  );
}
