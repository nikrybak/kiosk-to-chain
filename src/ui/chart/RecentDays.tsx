"use client";

import { useEffect, useState } from "react";

import type { ReportDto } from "~/modules/api";
import { gameConfig, uiConfig } from "~/modules/config";
import { api, queryString } from "~/ui/api";
import { useGame } from "~/ui/game";

import { DailyChart } from "./DailyChart";

export function RecentDays() {
  const { game, revision } = useGame();
  const [days, setDays] = useState<readonly ReportDto[]>([]);
  const to = Math.max(gameConfig.firstDay, game.day - 1);
  const from = Math.max(gameConfig.firstDay, to - uiConfig.recentDays + 1);

  useEffect(() => {
    let active = true;
    void api
      .get<readonly ReportDto[]>(`/reports/daily${queryString({ from, to })}`)
      .then((next) => {
        if (active) {
          setDays(next);
        }
      });
    return () => {
      active = false;
    };
  }, [from, to, revision]);

  return game.day > gameConfig.firstDay ? <DailyChart days={days} compact /> : null;
}
