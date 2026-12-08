import type { ButtonHTMLAttributes } from "react";

import { Icon, type IconName } from "~/ui/icons";

import styles from "./kit.module.css";

type CommandButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly icon: IconName;
  readonly label: string;
  readonly short: string;
  readonly badge?: number | string;
};

export function CommandButton({ icon, label, short, badge, ...rest }: CommandButtonProps) {
  return (
    <button type="button" className={styles.command} aria-label={label} title={label} {...rest}>
      <Icon name={icon} size={28} />
      <span className={styles.commandLabel}>{short}</span>
      {badge === undefined ? null : (
        <span className={styles.commandBadge} aria-hidden>
          {badge}
        </span>
      )}
    </button>
  );
}
