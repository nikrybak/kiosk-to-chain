import type { SkipReason, TargetMode } from "~/modules/automation";
import type { StageId } from "~/modules/config";
import type { EventType } from "~/modules/events";
import type { FeedTone } from "~/modules/feed";
import type {
  CountTotalField,
  MoneyTotalField,
  OperationSource,
  OperationType,
} from "~/modules/ledger";
import type { ConditionUnit, ExpansionKind } from "~/modules/progression";
import type { CheckUnit } from "~/modules/reconciliation";

export type ErrorDto = { readonly code: string; readonly message: string };

export type PageDto<T> = { readonly items: readonly T[]; readonly nextCursor: string | null };

export type TotalsDto = Readonly<Record<MoneyTotalField | CountTotalField, number>>;

export type ReportDto = {
  readonly scope: number;
  readonly from: number;
  readonly to: number;
  readonly revenue: number;
  readonly cogs: number;
  readonly grossProfit: number;
  readonly rent: number;
  readonly salary: number;
  readonly operatingExpenses: number;
  readonly result: number;
  readonly purchases: number;
  readonly expansion: number;
  readonly ownerTaken: number;
  readonly cashStart: number;
  readonly cashEnd: number;
  readonly cashFlow: number;
  readonly cashFlowMatches: boolean;
  readonly salesCount: number;
  readonly unitsSold: number;
  readonly operationsCount: number;
};

export type ProductDto = {
  readonly shopId: number;
  readonly productId: string;
  readonly name: string;
  readonly unit: string;
  readonly color: string;
  readonly price: number;
  readonly basePrice: number;
  readonly unitCost: number;
  readonly avgCost: number;
  readonly qty: number;
  readonly capacity: number;
  readonly soldToday: number;
  readonly lostToday: number;
};

export type ShopDto = {
  readonly id: number;
  readonly name: string;
  readonly openedDay: number;
  readonly customersPlanned: number;
  readonly customersServed: number;
  readonly queue: number;
  readonly debt: number;
  readonly rules: number;
  readonly totals: TotalsDto;
  readonly today: ReportDto;
  readonly stock: readonly ProductDto[];
};

export type ConditionDto = {
  readonly id: string;
  readonly label: string;
  readonly unit: ConditionUnit;
  readonly have: number;
  readonly need: number;
  readonly met: boolean;
};

export type ExpansionOptionDto = {
  readonly kind: ExpansionKind;
  readonly title: string;
  readonly price: number;
  readonly conditions: readonly ConditionDto[];
  readonly openings: readonly string[];
  readonly ready: boolean;
};

export type StageDto = {
  readonly id: StageId;
  readonly name: string;
  readonly capacityPerProduct: number;
  readonly customerFlow: number;
  readonly maxRulesPerShop: number;
  readonly rentPerDay: number;
  readonly salaryPerDay: number;
  readonly supplierDiscountPercent: number;
  readonly maxShops: number;
};

export type GameDto = {
  readonly seed: number;
  readonly day: number;
  readonly stageSinceDay: number;
  readonly startingCash: number;
  readonly stage: StageDto;
  readonly network: TotalsDto;
  readonly today: ReportDto;
  readonly shops: readonly ShopDto[];
  readonly options: readonly ExpansionOptionDto[];
};

export type OperationLineDto = {
  readonly productId: string;
  readonly name: string;
  readonly qty: number;
  readonly unitPrice: number;
  readonly unitCost: number;
  readonly stockBefore: number;
  readonly stockAfter: number;
};

export type OperationDto = {
  readonly id: number;
  readonly day: number;
  readonly shopId: number;
  readonly type: OperationType;
  readonly typeLabel: string;
  readonly source: OperationSource;
  readonly sourceLabel: string;
  readonly ruleId: number | null;
  readonly amount: number;
  readonly cost: number;
  readonly units: number;
  readonly cashBefore: number;
  readonly cashAfter: number;
  readonly lines: readonly OperationLineDto[];
};

export type RuleDto = {
  readonly id: number;
  readonly shopId: number;
  readonly productId: string;
  readonly productName: string;
  readonly threshold: number;
  readonly targetMode: TargetMode;
  readonly target: number;
  readonly coverDays: number;
  readonly enabled: boolean;
  readonly createdDay: number;
  readonly firedCount: number;
  readonly skippedCount: number;
  readonly lastSkipDay: number | null;
  readonly lastSkipReason: SkipReason | null;
};

export type RuleCheckDto = {
  readonly status: "fired" | "skipped";
  readonly ruleId: number;
  readonly reason: SkipReason | null;
  readonly operation: OperationDto | null;
};

export type PurchaseResultDto = {
  readonly operation: OperationDto;
  readonly partial: boolean;
};

export type SaleResultDto = {
  readonly operation: OperationDto | null;
  readonly productId: string | null;
  readonly wanted: number;
  readonly sold: number;
  readonly lost: number;
  readonly rules: readonly RuleCheckDto[];
};

export type DaySummaryDto = {
  readonly day: number;
  readonly customers: number;
  readonly sales: number;
  readonly unitsSold: number;
  readonly unitsLost: number;
  readonly rulesFired: number;
  readonly rulesSkipped: number;
  readonly operations: number;
  readonly revenue: number;
  readonly result: number;
  readonly unpaid: number;
};

export type GenerationDto = {
  readonly days: number;
  readonly fromDay: number;
  readonly toDay: number;
  readonly customers: number;
  readonly sales: number;
  readonly unitsSold: number;
  readonly unitsLost: number;
  readonly rulesFired: number;
  readonly rulesSkipped: number;
  readonly operations: number;
  readonly revenue: number;
  readonly result: number;
  readonly cashBefore: number;
  readonly cashAfter: number;
  readonly elapsedMs: number;
};

export type ExpansionResultDto = {
  readonly operation: OperationDto;
  readonly stage: StageId;
  readonly shopId: number;
  readonly shopName: string;
};

export type FeedEntryDto = {
  readonly id: number;
  readonly day: number;
  readonly shopId: number | null;
  readonly productId: string | null;
  readonly ruleId: number | null;
  readonly operationId: number | null;
  readonly type: EventType;
  readonly tone: FeedTone;
  readonly title: string;
  readonly text: string;
};

export type ReconciliationRowDto = {
  readonly metric: string;
  readonly scope: number;
  readonly unit: CheckUnit;
  readonly byTotals: number;
  readonly byRecords: number;
  readonly difference: number;
  readonly ok: boolean;
};

export type ReconciliationDto = {
  readonly ok: boolean;
  readonly operations: number;
  readonly lines: number;
  readonly days: number;
  readonly rows: readonly ReconciliationRowDto[];
  readonly mismatches: readonly ReconciliationRowDto[];
};

export type ObservationDto = {
  readonly day: number;
  readonly observed: number;
  readonly before: number;
  readonly after: number;
};

export type DemandDto = {
  readonly productId: string;
  readonly name: string;
  readonly base: number;
  readonly demand: number;
  readonly observations: number;
  readonly updatedDay: number;
  readonly recent: readonly ObservationDto[];
};

export type ForecastRuleDto = {
  readonly ruleId: number;
  readonly productId: string;
  readonly productName: string;
  readonly coverDays: number;
  readonly base: number;
  readonly demand: number;
  readonly baseTarget: number;
  readonly target: number;
};

export type AdaptationDto = {
  readonly shopId: number;
  readonly alpha: number;
  readonly minFactor: number;
  readonly maxFactor: number;
  readonly demand: readonly DemandDto[];
  readonly forecastRules: readonly ForecastRuleDto[];
  readonly lastResetDay: number | null;
};

export type SuggestionDto = {
  readonly shopId: number;
  readonly items: readonly { readonly productId: string; readonly qty: number }[];
};
