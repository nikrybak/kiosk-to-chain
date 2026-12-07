"use client";

import { useSyncExternalStore } from "react";

import { uiConfig } from "~/modules/config";

const query = `(max-width: ${String(uiConfig.narrowBreakpoint)}px)`;

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(query);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

export function useNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
