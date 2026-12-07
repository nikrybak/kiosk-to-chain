"use client";

import { useEffect, useState } from "react";

import { uiConfig } from "~/modules/config";

export function useDebounced(value: string): string {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebounced(value);
    }, uiConfig.searchDebounceMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [value]);
  return debounced;
}
