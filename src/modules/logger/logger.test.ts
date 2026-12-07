import { afterEach, describe, expect, it, vi } from "vitest";

import { Logger, logger, type LogRecord } from ".";

describe("logger", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    logger.resetSink();
    logger.setLevel("info");
  });

  it("is a single shared instance", () => {
    expect(logger).toBeInstanceOf(Logger);
  });

  it("passes records at or above the level to the sink", () => {
    const records: LogRecord[] = [];
    logger.setSink((record) => records.push(record));
    logger.debug("hidden");
    logger.info("day closed", { day: 3 });
    logger.warn("cash low");
    logger.error("failed", { code: "x" });
    expect(records.map((record) => record.level)).toEqual(["info", "warn", "error"]);
    expect(records[0]).toEqual({ level: "info", message: "day closed", fields: { day: 3 } });
    logger.setLevel("debug");
    logger.debug("shown");
    expect(records).toHaveLength(4);
  });

  it("writes json lines to stdout and stderr by default", () => {
    const out = vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    const err = vi.spyOn(process.stderr, "write").mockImplementation(() => true);
    logger.info("hello", { shop: 1 });
    logger.warn("careful");
    logger.error("broken");
    expect(out).toHaveBeenCalledWith('{"level":"info","message":"hello","shop":1}\n');
    expect(err).toHaveBeenCalledTimes(2);
  });
});
