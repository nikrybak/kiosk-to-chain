import type { AdaptationService } from "~/modules/adaptation";
import { productsForStage } from "~/modules/catalog";
import { gameConfig, stageDefinitions, type StageDefinition } from "~/modules/config";
import type { EventService } from "~/modules/events";
import type { InventoryService, ShopId } from "~/modules/inventory";
import {
  networkScope,
  type LedgerService,
  type Operation,
  type PurchaseTerms,
} from "~/modules/ledger";
import { zero, type Kopecks } from "~/modules/money";

import {
  ExpansionNotReadyError,
  GameNotStartedError,
  NoExpansionError,
  ShopNotFoundError,
} from "./errors";
import type { ProgressionRepository } from "./repository";
import { nextStage, shopName, shopOption, stageOption } from "./rules";
import type { ExpansionOption, GameState, Shop } from "./types";

export type Expansion = {
  readonly operation: Operation;
  readonly state: GameState;
  readonly shop: Shop;
};

export class ProgressionService {
  constructor(
    private readonly repository: ProgressionRepository,
    private readonly ledger: LedgerService,
    private readonly inventory: InventoryService,
    private readonly adaptation: AdaptationService,
    private readonly events: EventService,
  ) {}

  start(seed: number, startingCash: Kopecks): GameState {
    const state: GameState = {
      seed,
      day: gameConfig.firstDay,
      stage: "kiosk",
      stageSinceDay: gameConfig.firstDay,
      startingCash,
    };
    this.repository.save(state);
    this.ledger.openScope(networkScope, gameConfig.firstDay - 1, startingCash);
    this.createShop(state, gameConfig.headShopId);
    return state;
  }

  isStarted(): boolean {
    return this.repository.load() !== undefined;
  }

  state(): GameState {
    const state = this.repository.load();
    if (state === undefined) {
      throw new GameNotStartedError();
    }
    return state;
  }

  save(state: GameState): void {
    this.repository.save(state);
  }

  stage(): StageDefinition {
    return stageDefinitions[this.state().stage];
  }

  terms(): PurchaseTerms {
    const stage = this.stage();
    return { capacity: stage.capacityPerProduct, discountPercent: stage.supplierDiscountPercent };
  }

  shops(): readonly Shop[] {
    return this.repository.shops();
  }

  shop(id: ShopId): Shop {
    const shop = this.repository.findShop(id);
    if (shop === undefined) {
      throw new ShopNotFoundError(id);
    }
    return shop;
  }

  saveShop(shop: Shop): void {
    this.repository.saveShop(shop);
  }

  options(): readonly ExpansionOption[] {
    const state = this.state();
    const network = this.ledger.totals(networkScope);
    return [stageOption(state, network), shopOption(state, network, this.shops().length)].filter(
      (option) => option !== null,
    );
  }

  advance(): Expansion {
    const state = this.state();
    const option = stageOption(state, this.ledger.totals(networkScope));
    const to = nextStage(state.stage);
    if (option === null || to === null) {
      throw new NoExpansionError();
    }
    this.assertReady(option);
    const head = this.shop(gameConfig.headShopId);
    const operation = this.pay(state, head.id, option);
    const next: GameState = { ...state, stage: to, stageSinceDay: state.day };
    this.repository.save(next);
    const renamed = { ...head, name: shopName(to, head.id, gameConfig.headShopId) };
    this.repository.saveShop(renamed);
    for (const shop of this.shops()) {
      this.inventory.stock(shop.id, productsForStage(to));
      this.adaptation.track(shop.id, productsForStage(to), state.day);
    }
    this.events.record({
      day: state.day,
      shopId: head.id,
      type: "stage_changed",
      operationId: operation.id,
      payload: { from: state.stage, to, price: option.price },
    });
    return { operation, state: next, shop: renamed };
  }

  openShop(): Expansion {
    const state = this.state();
    const option = shopOption(state, this.ledger.totals(networkScope), this.shops().length);
    if (option === null) {
      throw new NoExpansionError();
    }
    this.assertReady(option);
    const id = Math.max(...this.shops().map((shop) => shop.id)) + 1;
    const shop = this.createShop(state, id);
    const operation = this.pay(state, id, option);
    this.events.record({
      day: state.day,
      shopId: id,
      type: "shop_opened",
      operationId: operation.id,
      payload: { name: shop.name, price: option.price },
    });
    return { operation, state, shop };
  }

  private createShop(state: GameState, id: ShopId): Shop {
    const shop: Shop = {
      id,
      name: shopName(state.stage, id, gameConfig.headShopId),
      openedDay: state.day,
      customersPlanned: 0,
      customersServed: 0,
      rentDebt: zero,
      salaryDebt: zero,
    };
    this.repository.saveShop(shop);
    this.ledger.openScope(id, state.day - 1, zero);
    this.inventory.stock(id, productsForStage(state.stage));
    this.adaptation.track(id, productsForStage(state.stage), state.day);
    return shop;
  }

  private pay(state: GameState, shopId: ShopId, option: ExpansionOption): Operation {
    return this.ledger.post({
      type: "expansion",
      day: state.day,
      shopId,
      source: "player",
      ruleId: null,
      amount: option.price,
    });
  }

  private assertReady(option: ExpansionOption): void {
    if (!option.ready) {
      throw new ExpansionNotReadyError(option.conditions.filter((item) => !item.met));
    }
  }
}
