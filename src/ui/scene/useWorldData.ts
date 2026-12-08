"use client";

import { useEffect, useState } from "react";

import type { AdaptationDto, DemandDto, ReportDto } from "~/modules/api";
import { gameConfig, uiConfig } from "~/modules/config";
import { api, queryString } from "~/ui/api";
import { useGame } from "~/ui/game";

export function useRecentDays(): readonly ReportDto[] {
  const { game, revision } = useGame();
  const [days, setDays] = useState<readonly ReportDto[]>([]);
  const to = game.day - 1;
  const from = Math.max(gameConfig.firstDay, to - uiConfig.recentDays + 1);

  useEffect(() => {
    if (to < gameConfig.firstDay) {
      return;
    }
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

  return to < gameConfig.firstDay ? [] : days;
}

export function useDemand(): readonly DemandDto[] {
  const { shop, revision } = useGame();
  const [demand, setDemand] = useState<readonly DemandDto[]>([]);

  useEffect(() => {
    let active = true;
    void api.get<AdaptationDto>(`/adaptation${queryString({ shopId: shop.id })}`).then((next) => {
      if (active) {
        setDemand(next.demand);
      }
    });
    return () => {
      active = false;
    };
  }, [shop.id, revision]);

  return demand;
}
