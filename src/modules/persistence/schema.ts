export const migrations: readonly string[] = [
  `
  CREATE TABLE game (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    seed INTEGER NOT NULL,
    day INTEGER NOT NULL CHECK (day >= 1),
    stage TEXT NOT NULL,
    stage_since_day INTEGER NOT NULL,
    starting_cash INTEGER NOT NULL CHECK (starting_cash >= 0)
  );

  CREATE TABLE shops (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    opened_day INTEGER NOT NULL,
    customers_planned INTEGER NOT NULL DEFAULT 0 CHECK (customers_planned >= 0),
    customers_served INTEGER NOT NULL DEFAULT 0 CHECK (customers_served >= 0),
    rent_debt INTEGER NOT NULL DEFAULT 0 CHECK (rent_debt >= 0),
    salary_debt INTEGER NOT NULL DEFAULT 0 CHECK (salary_debt >= 0)
  );

  CREATE TABLE products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    search_key TEXT NOT NULL,
    unit TEXT NOT NULL,
    supplier_price INTEGER NOT NULL CHECK (supplier_price > 0),
    base_price INTEGER NOT NULL CHECK (base_price > 0),
    base_demand REAL NOT NULL CHECK (base_demand > 0),
    stage TEXT NOT NULL,
    sort_order INTEGER NOT NULL
  );

  CREATE INDEX products_search ON products (search_key);

  CREATE TABLE shop_products (
    shop_id INTEGER NOT NULL REFERENCES shops (id),
    product_id TEXT NOT NULL REFERENCES products (id),
    price INTEGER NOT NULL CHECK (price > 0),
    qty INTEGER NOT NULL CHECK (qty >= 0),
    avg_cost INTEGER NOT NULL CHECK (avg_cost >= 0),
    sold_today INTEGER NOT NULL DEFAULT 0 CHECK (sold_today >= 0),
    lost_today INTEGER NOT NULL DEFAULT 0 CHECK (lost_today >= 0),
    PRIMARY KEY (shop_id, product_id)
  ) WITHOUT ROWID;

  CREATE TABLE operations (
    id INTEGER PRIMARY KEY,
    day INTEGER NOT NULL,
    shop_id INTEGER NOT NULL REFERENCES shops (id),
    type TEXT NOT NULL,
    source TEXT NOT NULL,
    rule_id INTEGER REFERENCES rules (id),
    amount INTEGER NOT NULL,
    cost INTEGER NOT NULL DEFAULT 0 CHECK (cost >= 0),
    units INTEGER NOT NULL DEFAULT 0 CHECK (units >= 0),
    cash_before INTEGER NOT NULL CHECK (cash_before >= 0),
    cash_after INTEGER NOT NULL CHECK (cash_after >= 0),
    CHECK (cash_after = cash_before + amount)
  );

  CREATE INDEX operations_day ON operations (day, id);
  CREATE INDEX operations_shop ON operations (shop_id, id);
  CREATE INDEX operations_type ON operations (type, id);
  CREATE INDEX operations_source ON operations (source, id);

  CREATE TABLE operation_lines (
    id INTEGER PRIMARY KEY,
    operation_id INTEGER NOT NULL REFERENCES operations (id),
    product_id TEXT NOT NULL REFERENCES products (id),
    qty INTEGER NOT NULL CHECK (qty > 0),
    unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
    unit_cost INTEGER NOT NULL CHECK (unit_cost >= 0),
    stock_before INTEGER NOT NULL CHECK (stock_before >= 0),
    stock_after INTEGER NOT NULL CHECK (stock_after >= 0)
  );

  CREATE INDEX operation_lines_product ON operation_lines (product_id, operation_id);
  CREATE INDEX operation_lines_operation ON operation_lines (operation_id);

  CREATE TABLE events (
    id INTEGER PRIMARY KEY,
    day INTEGER NOT NULL,
    shop_id INTEGER REFERENCES shops (id),
    type TEXT NOT NULL,
    product_id TEXT REFERENCES products (id),
    rule_id INTEGER REFERENCES rules (id),
    operation_id INTEGER REFERENCES operations (id),
    payload TEXT NOT NULL
  );

  CREATE INDEX events_day ON events (day, id);
  CREATE INDEX events_type ON events (type, id);

  CREATE TABLE rules (
    id INTEGER PRIMARY KEY,
    shop_id INTEGER NOT NULL REFERENCES shops (id),
    product_id TEXT NOT NULL REFERENCES products (id),
    threshold INTEGER NOT NULL CHECK (threshold >= 0),
    target_mode TEXT NOT NULL,
    target INTEGER NOT NULL CHECK (target > 0),
    cover_days INTEGER NOT NULL CHECK (cover_days > 0),
    enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
    created_day INTEGER NOT NULL,
    fired_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0,
    last_skip_day INTEGER,
    last_skip_reason TEXT,
    deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
  );

  CREATE INDEX rules_shop_product ON rules (shop_id, product_id);

  CREATE TABLE adaptation_params (
    shop_id INTEGER NOT NULL REFERENCES shops (id),
    product_id TEXT NOT NULL REFERENCES products (id),
    base REAL NOT NULL CHECK (base > 0),
    demand REAL NOT NULL CHECK (demand > 0),
    observations INTEGER NOT NULL DEFAULT 0,
    updated_day INTEGER NOT NULL,
    PRIMARY KEY (shop_id, product_id)
  ) WITHOUT ROWID;

  CREATE TABLE adaptation_log (
    id INTEGER PRIMARY KEY,
    day INTEGER NOT NULL,
    shop_id INTEGER NOT NULL REFERENCES shops (id),
    product_id TEXT REFERENCES products (id),
    kind TEXT NOT NULL,
    observed REAL,
    demand_before REAL,
    demand_after REAL
  );

  CREATE INDEX adaptation_log_product ON adaptation_log (shop_id, product_id, id);

  CREATE TABLE totals (
    scope INTEGER PRIMARY KEY,
    cash INTEGER NOT NULL,
    owner_taken INTEGER NOT NULL,
    revenue INTEGER NOT NULL,
    cogs INTEGER NOT NULL,
    purchases INTEGER NOT NULL,
    rent INTEGER NOT NULL,
    salary INTEGER NOT NULL,
    expansion INTEGER NOT NULL,
    sales_count INTEGER NOT NULL,
    operations_count INTEGER NOT NULL,
    units_sold INTEGER NOT NULL,
    units_purchased INTEGER NOT NULL
  );

  CREATE TABLE daily_totals (
    day INTEGER NOT NULL,
    scope INTEGER NOT NULL,
    cash INTEGER NOT NULL,
    owner_taken INTEGER NOT NULL,
    revenue INTEGER NOT NULL,
    cogs INTEGER NOT NULL,
    purchases INTEGER NOT NULL,
    rent INTEGER NOT NULL,
    salary INTEGER NOT NULL,
    expansion INTEGER NOT NULL,
    sales_count INTEGER NOT NULL,
    operations_count INTEGER NOT NULL,
    units_sold INTEGER NOT NULL,
    units_purchased INTEGER NOT NULL,
    PRIMARY KEY (scope, day)
  ) WITHOUT ROWID;
  `,
];
