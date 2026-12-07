import styles from "./kit.module.css";

type ChipsProps<T extends string> = {
  readonly label: string;
  readonly options: readonly { readonly value: T; readonly label: string }[];
  readonly selected: readonly T[];
  readonly onToggle: (value: T) => void;
};

export function Chips<T extends string>({ label, options, selected, onToggle }: ChipsProps<T>) {
  return (
    <div className={styles.chips} role="group" aria-label={label}>
      <span className={styles.chipsLabel}>{label}</span>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={styles.chip}
          aria-pressed={selected.includes(option.value)}
          onClick={() => {
            onToggle(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
