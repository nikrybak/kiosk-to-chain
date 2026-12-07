export const logLevels = ["debug", "info", "warn", "error"] as const;

export type LogLevel = (typeof logLevels)[number];

export type LogFields = Readonly<Record<string, string | number | boolean | null>>;

export type LogRecord = {
  readonly level: LogLevel;
  readonly message: string;
  readonly fields: LogFields;
};

export type LogSink = (record: LogRecord) => void;
