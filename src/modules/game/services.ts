import { AdaptationService } from "~/modules/adaptation";
import { AutomationService } from "~/modules/automation";
import { listProducts } from "~/modules/catalog";
import { EventService } from "~/modules/events";
import { InventoryService } from "~/modules/inventory";
import { LedgerService, PurchaseService, type PurchasingOptions } from "~/modules/ledger";
import type { Kopecks } from "~/modules/money";
import {
  SqliteAdaptationRepository,
  SqliteCatalogRepository,
  SqliteEventsRepository,
  SqliteInventoryRepository,
  SqliteLedgerRepository,
  SqliteProgressionRepository,
  SqliteReconciliationRepository,
  SqliteRulesRepository,
  type Database,
} from "~/modules/persistence";
import { ProgressionService } from "~/modules/progression";
import { ReconciliationService } from "~/modules/reconciliation";
import { ReportService } from "~/modules/reports";
import { SimulationService } from "~/modules/simulation";

export type Services = {
  readonly database: Database;
  readonly inventory: InventoryService;
  readonly ledger: LedgerService;
  readonly purchases: PurchaseService;
  readonly events: EventService;
  readonly adaptation: AdaptationService;
  readonly automation: AutomationService;
  readonly progression: ProgressionService;
  readonly reports: ReportService;
  readonly reconciliation: ReconciliationService;
  readonly simulation: SimulationService;
};

export type ServiceOptions = {
  readonly purchasing?: PurchasingOptions;
  readonly clock?: () => number;
};

export function createServices(database: Database, options: ServiceOptions = {}): Services {
  const inventory = new InventoryService(new SqliteInventoryRepository(database));
  const ledger = new LedgerService(new SqliteLedgerRepository(database), inventory);
  const events = new EventService(new SqliteEventsRepository(database));
  const purchases = new PurchaseService(ledger, inventory, events, options.purchasing);
  const adaptation = new AdaptationService(new SqliteAdaptationRepository(database));
  const automation = new AutomationService(
    new SqliteRulesRepository(database),
    inventory,
    purchases,
    adaptation,
    events,
  );
  const progression = new ProgressionService(
    new SqliteProgressionRepository(database),
    ledger,
    inventory,
    adaptation,
    events,
  );
  const reports = new ReportService(ledger);
  const reconciliation = new ReconciliationService(new SqliteReconciliationRepository(database));
  const simulation = new SimulationService(
    progression,
    inventory,
    ledger,
    automation,
    adaptation,
    events,
    reports,
    options.clock,
  );
  return {
    database,
    inventory,
    ledger,
    purchases,
    events,
    adaptation,
    automation,
    progression,
    reports,
    reconciliation,
    simulation,
  };
}

export function startGame(services: Services, seed: number, startingCash: Kopecks): void {
  services.database.transaction(() => {
    new SqliteCatalogRepository(services.database).upsertAll(listProducts());
    services.progression.start(seed, startingCash);
    services.simulation.openDay();
  });
}
