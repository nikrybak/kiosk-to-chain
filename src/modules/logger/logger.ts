import { logLevels, type LogFields, type LogLevel, type LogRecord, type LogSink } from "./types";

function writeToStream(record: LogRecord): void {
  const line = `${JSON.stringify({ level: record.level, message: record.message, ...record.fields })}\n`;
  const stream =
    record.level === "error" || record.level === "warn" ? process.stderr : process.stdout;
  stream.write(line);
}

export class Logger {
  private sink: LogSink = writeToStream;
  private minLevel: LogLevel = "info";

  setSink(sink: LogSink): void {
    this.sink = sink;
  }

  resetSink(): void {
    this.sink = writeToStream;
  }

  setLevel(level: LogLevel): void {
    this.minLevel = level;
  }

  debug(message: string, fields: LogFields = {}): void {
    this.write("debug", message, fields);
  }

  info(message: string, fields: LogFields = {}): void {
    this.write("info", message, fields);
  }

  warn(message: string, fields: LogFields = {}): void {
    this.write("warn", message, fields);
  }

  error(message: string, fields: LogFields = {}): void {
    this.write("error", message, fields);
  }

  private write(level: LogLevel, message: string, fields: LogFields): void {
    if (logLevels.indexOf(level) < logLevels.indexOf(this.minLevel)) {
      return;
    }
    this.sink({ level, message, fields });
  }
}

export const logger = new Logger();
