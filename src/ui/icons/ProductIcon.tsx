import type { ReactNode } from "react";

import styles from "./icons.module.css";

type Drawing = (color: string) => ReactNode;

const box: Drawing = (color) => (
  <>
    <rect x="6" y="9" width="20" height="17" rx="2" fill={color} />
    <path d="M6 15h20M16 9v6" />
  </>
);

const drawings: Readonly<Partial<Record<string, Drawing>>> = {
  water: (color) => (
    <>
      <path d="M13 3h6v4l2 3v17a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2V10l2-3Z" fill={color} />
      <path d="M11 15h10M11 21h10" className={styles.shine} />
    </>
  ),
  gum: (color) => (
    <>
      <rect x="5" y="9" width="22" height="14" rx="3" fill={color} />
      <path d="M10 9v14M16 9v14M22 9v14" />
    </>
  ),
  chocolate: (color) => (
    <>
      <rect x="7" y="4" width="18" height="24" rx="2" fill={color} />
      <path d="M7 12h18M7 20h18M16 4v24" />
      <path d="M7 4h18v6H7z" className={styles.wrap} />
    </>
  ),
  chips: (color) => (
    <>
      <path d="M8 4h16l-2 3 2 3v14l-2 3H10l-2-3V10l2-3Z" fill={color} />
      <ellipse cx="16" cy="17" rx="4.5" ry="3.5" className={styles.wrap} />
    </>
  ),
  newspaper: (color) => (
    <>
      <path d="M5 6h19v20H8a3 3 0 0 1-3-3Z" fill={color} />
      <path d="M24 10h3v13a3 3 0 0 1-3 3M9 11h11M9 15h11M9 19h7" />
    </>
  ),
  bread: (color) => (
    <>
      <path d="M4 18a12 7 0 0 1 24 0v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z" fill={color} />
      <path d="M10 13l2 4M15 12l2 4M20 13l2 4" />
    </>
  ),
  milk: (color) => (
    <>
      <path d="M10 9 13 4h6l3 5v18a1 1 0 0 1-1 1H11a1 1 0 0 1-1-1Z" fill={color} />
      <path d="M10 9h12M10 16h12" />
      <path d="M10 16h12v7H10z" className={styles.label} />
    </>
  ),
  coffee: (color) => (
    <>
      <path d="M8 6h16l1 21H7Z" fill={color} />
      <path d="M8 6l2-2h12l2 2" />
      <ellipse cx="16" cy="17" rx="3" ry="4" className={styles.wrap} />
    </>
  ),
  apples: (color) => (
    <>
      <path
        d="M16 9c-4-3-10-1-10 6s4 12 7 12c1.5 0 2-.8 3-.8s1.5.8 3 .8c3 0 7-5 7-12S20 6 16 9Z"
        fill={color}
      />
      <path d="M16 9c0-3 1-5 3-6" />
      <path d="M17 6c2-2 5-2 6 0-2 1.5-4 1.5-6 0Z" className={styles.leaf} />
    </>
  ),
  cheese: (color) => (
    <>
      <path d="M4 14 22 6l6 8v12H4Z" fill={color} />
      <path d="M4 14h24" />
      <circle cx="11" cy="20" r="2" className={styles.hole} />
      <circle cx="20" cy="18" r="1.5" className={styles.hole} />
      <circle cx="23" cy="23" r="1.2" className={styles.hole} />
    </>
  ),
};

export function ProductIcon({
  productId,
  color,
  size = 32,
}: Readonly<{ productId: string; color: string; size?: number }>) {
  const draw = drawings[productId] ?? box;
  return (
    <svg
      className={styles.product}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden
      focusable="false"
    >
      {draw(color)}
    </svg>
  );
}
