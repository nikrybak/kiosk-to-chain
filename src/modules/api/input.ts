import { InputError, inputProblems } from "./errors";

export type Fields = Readonly<Record<string, unknown>>;

function isFields(value: unknown): value is Fields {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function readFields(request: Request): Promise<Fields> {
  const body: unknown = await request.json().catch(() => null);
  if (!isFields(body)) {
    throw new InputError(inputProblems.json);
  }
  return body;
}

export function integer(value: unknown, label: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new InputError(inputProblems.integer(label, min, max));
  }
  return value;
}

export function text(value: unknown, label: string, max: number): string {
  if (typeof value !== "string" || value.length > max) {
    throw new InputError(inputProblems.text(label, max));
  }
  return value;
}

export function choice<T extends string>(value: unknown, label: string, values: readonly T[]): T {
  const found = values.find((item) => item === value);
  if (found === undefined) {
    throw new InputError(inputProblems.choice(label, values));
  }
  return found;
}

export function flag(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new InputError(inputProblems.flag(label));
  }
  return value;
}

export function list(value: unknown, label: string, max: number): readonly Fields[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > max) {
    throw new InputError(inputProblems.list(label, max));
  }
  return value.map((item: unknown) => {
    if (!isFields(item)) {
      throw new InputError(inputProblems.item(label));
    }
    return item;
  });
}

export function optional<T>(value: unknown, read: (present: unknown) => T): T | undefined {
  return value === undefined ? undefined : read(value);
}

function queryNumber(raw: string): number | string {
  return /^-?\d+$/u.test(raw) ? Number(raw) : raw;
}

export class Query {
  private readonly params: URLSearchParams;

  constructor(request: Request) {
    this.params = new URL(request.url).searchParams;
  }

  integer(key: string, label: string, min: number, max: number, fallback: number): number {
    const raw = this.params.get(key);
    return raw === null || raw === "" ? fallback : integer(queryNumber(raw), label, min, max);
  }

  requiredInteger(key: string, label: string, min: number, max: number): number {
    return integer(queryNumber(this.params.get(key) ?? ""), label, min, max);
  }

  optionalInteger(key: string, label: string, min: number, max: number): number | null {
    const raw = this.params.get(key);
    return raw === null || raw === "" ? null : integer(queryNumber(raw), label, min, max);
  }

  text(key: string, label: string, max: number): string {
    return text(this.params.get(key) ?? "", label, max);
  }

  cursor(): string | null {
    const raw = this.params.get("cursor");
    return raw === null || raw === "" ? null : raw;
  }

  choice<T extends string>(key: string, label: string, values: readonly T[], fallback: T): T {
    const raw = this.params.get(key);
    return raw === null || raw === "" ? fallback : choice(raw, label, values);
  }

  choices<T extends string>(key: string, label: string, values: readonly T[]): readonly T[] {
    return this.params
      .getAll(key)
      .flatMap((raw) => raw.split(","))
      .filter((raw) => raw !== "")
      .map((raw) => choice(raw, label, values));
  }
}
