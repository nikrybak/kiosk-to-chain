"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import type { GameDto, ShopDto } from "~/modules/api";
import { gameConfig, uiConfig } from "~/modules/config";
import { api, ApiError } from "~/ui/api";

import type { ActionReport, NewSceneEvent, NewToast, SceneEvent, Toast } from "./types";

type GameContextValue = {
  readonly game: GameDto;
  readonly shop: ShopDto;
  readonly selectShop: (shopId: number) => void;
  readonly busy: boolean;
  readonly revision: number;
  readonly toasts: readonly Toast[];
  readonly scene: readonly SceneEvent[];
  readonly dismiss: (id: number) => void;
  readonly notify: (toast: NewToast) => void;
  readonly run: <T>(
    work: () => Promise<T>,
    report: (result: T) => ActionReport,
  ) => Promise<T | null>;
  readonly refresh: () => Promise<void>;
};

const GameContext = createContext<GameContextValue | null>(null);

export function useGame(): GameContextValue {
  const value = useContext(GameContext);
  if (value === null) {
    throw new Error("useGame outside of GameProvider");
  }
  return value;
}

export function GameProvider({
  initial,
  children,
}: Readonly<{ initial: GameDto; children: ReactNode }>) {
  const [game, setGame] = useState(initial);
  const [shopId, setShopId] = useState(initial.shops[0]?.id ?? gameConfig.headShopId);
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState<readonly Toast[]>([]);
  const [scene, setScene] = useState<readonly SceneEvent[]>([]);
  const counter = useRef(0);

  const nextId = useCallback(() => {
    counter.current += 1;
    return counter.current;
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback(
    (toast: NewToast) => {
      const id = nextId();
      setToasts((current) => [{ ...toast, id }, ...current].slice(0, 4));
      window.setTimeout(() => {
        dismiss(id);
      }, uiConfig.toastMs);
    },
    [dismiss, nextId],
  );

  const play = useCallback(
    (events: readonly NewSceneEvent[]) => {
      const added = events.map((event) => ({ ...event, id: nextId() }));
      setScene((current) => [...current, ...added]);
      window.setTimeout(() => {
        const ids = new Set(added.map((event) => event.id));
        setScene((current) => current.filter((event) => !ids.has(event.id)));
      }, uiConfig.truckMs);
    },
    [nextId],
  );

  const refresh = useCallback(async () => {
    const next = await api.get<GameDto>("/game");
    setGame(next);
    setShopId((current) =>
      next.shops.some((shop) => shop.id === current) ? current : gameConfig.headShopId,
    );
    setRevision((current) => current + 1);
  }, []);

  const run = useCallback(
    async <T,>(work: () => Promise<T>, report: (result: T) => ActionReport): Promise<T | null> => {
      setBusy(true);
      try {
        const result = await work();
        const { toast, scene: events } = report(result);
        notify(toast);
        play(events);
        return result;
      } catch (error) {
        notify({
          tone: "loss",
          title: "Не получилось",
          lines: [
            error instanceof ApiError ? error.message : "Сервер не ответил, попробуйте ещё раз",
          ],
        });
        return null;
      } finally {
        await refresh().catch(() => undefined);
        setBusy(false);
      }
    },
    [notify, play, refresh],
  );

  const shop = game.shops.find((item) => item.id === shopId) ?? game.shops[0];

  const value = useMemo<GameContextValue>(
    () => ({
      game,
      shop,
      selectShop: setShopId,
      busy,
      revision,
      toasts,
      scene,
      dismiss,
      notify,
      run,
      refresh,
    }),
    [game, shop, busy, revision, toasts, scene, dismiss, notify, run, refresh],
  );

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}
