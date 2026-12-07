import type { AdaptationLogEntry, DemandParam } from "~/modules/adaptation";
import type { Rule } from "~/modules/automation";
import type { ProductId } from "~/modules/catalog";
import type { StageDefinition } from "~/modules/config";
import type { ShopId, StockItem } from "~/modules/inventory";
import type { PurchaseItem, Totals } from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";
import type { ExpansionOption, GameState, Shop } from "~/modules/progression";
import type { PeriodReport } from "~/modules/reports";

export type ShopView = {
  readonly shop: Shop;
  readonly totals: Totals;
  readonly today: PeriodReport;
  readonly stock: readonly StockItem[];
  readonly queue: number;
  readonly rules: number;
};

export type GameView = {
  readonly state: GameState;
  readonly stage: StageDefinition;
  readonly network: Totals;
  readonly today: PeriodReport;
  readonly shops: readonly ShopView[];
  readonly options: readonly ExpansionOption[];
};

export type PurchaseCommand = {
  readonly shopId: ShopId;
  readonly items: readonly PurchaseItem[];
};

export type PriceCommand = {
  readonly shopId: ShopId;
  readonly productId: ProductId;
  readonly price: Kopecks;
};

export type DemandView = {
  readonly param: DemandParam;
  readonly recent: readonly AdaptationLogEntry[];
};

export type ForecastRuleView = {
  readonly rule: Rule;
  readonly demand: number;
  readonly base: number;
  readonly baseTarget: number;
  readonly target: number;
};

export type AdaptationView = {
  readonly shopId: ShopId;
  readonly demand: readonly DemandView[];
  readonly forecastRules: readonly ForecastRuleView[];
  readonly lastReset: AdaptationLogEntry | null;
};
