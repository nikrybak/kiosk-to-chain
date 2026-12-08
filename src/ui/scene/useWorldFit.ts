"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

import { uiConfig } from "~/modules/config";

import { sceneSize } from "./layout";

type Box = { readonly width: number; readonly height: number };

export type WorldFit = {
  readonly ref: RefObject<HTMLElement | null>;
  readonly scale: number | null;
  readonly overflow: boolean;
  readonly viewport: number;
};

export function useWorldFit(worldWidth: number): WorldFit {
  const ref = useRef<HTMLElement>(null);
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (element === null) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  if (box === null || box.height === 0) {
    return { ref, scale: null, overflow: false, viewport: 0 };
  }
  const fill = box.height / sceneSize.height;
  const fitWidth = box.width / worldWidth;
  const scale = fitWidth >= uiConfig.minWorldScale ? Math.min(fill, fitWidth) : fill;
  return { ref, scale, overflow: worldWidth * scale > box.width + 1, viewport: box.width };
}
