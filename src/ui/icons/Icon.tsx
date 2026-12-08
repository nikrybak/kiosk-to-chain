import type { ReactNode } from "react";

import styles from "./icons.module.css";

export const iconNames = [
  "coin",
  "piggy",
  "trend",
  "revenue",
  "truck",
  "person",
  "hand",
  "moon",
  "forward",
  "crate",
  "ledger",
  "abacus",
  "clipboard",
  "chart",
  "crane",
  "scroll",
  "restart",
  "close",
  "star",
  "menu",
  "map",
] as const;

export type IconName = (typeof iconNames)[number];

const drawings: Readonly<Record<IconName, ReactNode>> = {
  coin: (
    <>
      <circle cx="12" cy="12" r="9" className={styles.gold} />
      <circle cx="12" cy="12" r="6" />
      <path d="M10 8.5h3a2 2 0 0 1 0 4h-3v-4Zm0 4v4m-1.5-2h4" />
    </>
  ),
  piggy: (
    <>
      <path
        d="M4 12a7 6 0 0 1 12.5-3.6L20 7v4l1 1v3l-2 .5-1.6 2.5V20h-3v-1.5h-4V20h-3v-2.5A6 6 0 0 1 4 12Z"
        className={styles.pink}
      />
      <circle cx="16" cy="11" r="0.8" className={styles.dot} />
      <path d="M9 7.5h4" />
    </>
  ),
  trend: <path d="M3 17 9 11l4 4 8-8m-5 0h5v5" />,
  revenue: (
    <>
      <rect x="3" y="6" width="18" height="12" rx="2" className={styles.green} />
      <circle cx="12" cy="12" r="2.6" />
      <path d="M6 9v.01M18 15v.01" />
    </>
  ),
  truck: (
    <>
      <path d="M2 6h11v10H2z" className={styles.blue} />
      <path d="M13 9h4l4 4v3h-8z" />
      <circle cx="6" cy="17.5" r="2" className={styles.dark} />
      <circle cx="17" cy="17.5" r="2" className={styles.dark} />
    </>
  ),
  person: (
    <>
      <circle cx="12" cy="7" r="3.5" className={styles.skin} />
      <path d="M5 21v-2a7 7 0 0 1 14 0v2Z" className={styles.teal} />
    </>
  ),
  hand: (
    <>
      <path
        d="M7 12V6.5a1.5 1.5 0 0 1 3 0V11V4.5a1.5 1.5 0 0 1 3 0V11V6a1.5 1.5 0 0 1 3 0v6.5l1.2-1.6a1.6 1.6 0 0 1 2.6 1.8L16 19a4 4 0 0 1-3.4 2H11a4 4 0 0 1-4-4Z"
        className={styles.skin}
      />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" className={styles.gold} />,
  forward: (
    <>
      <path d="M3 6v12l8-6Z" className={styles.gold} />
      <path d="M12 6v12l8-6Z" className={styles.gold} />
    </>
  ),
  crate: (
    <>
      <rect x="3" y="5" width="18" height="15" rx="1.5" className={styles.wood} />
      <path d="M3 10h18M3 15h18M8 5v15M16 5v15" />
    </>
  ),
  ledger: (
    <>
      <path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2Z" className={styles.paper} />
      <path d="M5 19a2 2 0 0 1 2-2h12M9 7h6M9 10.5h6M9 14h3" />
    </>
  ),
  abacus: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" className={styles.wood} />
      <path d="M3 8.5h18M3 15.5h18" />
      <circle cx="8" cy="8.5" r="1.6" className={styles.red} />
      <circle cx="12.5" cy="8.5" r="1.6" className={styles.red} />
      <circle cx="15" cy="15.5" r="1.6" className={styles.gold} />
    </>
  ),
  clipboard: (
    <>
      <rect x="5" y="4" width="14" height="17" rx="2" className={styles.paper} />
      <path d="M9 3h6v3H9z" className={styles.dark} />
      <path d="m8.5 12 2 2 4-4M8.5 17.5h7" />
    </>
  ),
  chart: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" className={styles.paper} />
      <path d="M7 17v-4M11 17V8M15 17v-6M19 17V6" />
    </>
  ),
  crane: (
    <>
      <path d="M6 21V4h2v17M3 21h8M7 4h13M7 4l-3 3M17 4v5" />
      <rect x="15" y="9" width="4" height="3.5" className={styles.wood} />
      <path d="M7 4l5 0-5 5" className={styles.gold} />
    </>
  ),
  scroll: (
    <>
      <path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 0 2 2H8a2 2 0 0 1-2-2Z" className={styles.paper} />
      <path d="M10 8.5h6M10 12h6M10 15.5h4" />
    </>
  ),
  restart: <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  map: (
    <>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2Z" className={styles.paper} />
      <path d="M9 4v14M15 6v14" />
    </>
  ),
  star: (
    <path
      d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8Z"
      className={styles.gold}
    />
  ),
};

export function Icon({ name, size = 24 }: Readonly<{ name: IconName; size?: number }>) {
  return (
    <svg
      className={styles.icon}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
    >
      {drawings[name]}
    </svg>
  );
}
