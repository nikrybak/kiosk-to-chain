import type { CSSProperties } from "react";

import { palette, uiConfig } from "~/modules/config";

function kebab(name: string): string {
  return name.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`);
}

export function themeStyle(): CSSProperties {
  return Object.fromEntries([
    ...Object.entries(palette).map(([name, color]) => [`--${kebab(name)}`, color]),
    ["--truck-ms", `${String(uiConfig.truckMs)}ms`],
    ["--floater-ms", `${String(uiConfig.floaterMs)}ms`],
    ["--night-ms", `${String(uiConfig.nightMs)}ms`],
    ["--row-height", `${String(uiConfig.rowHeight)}px`],
    ["--narrow-row-height", `${String(uiConfig.narrowRowHeight)}px`],
  ]) as CSSProperties;
}
