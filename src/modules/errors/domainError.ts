export const errorKinds = ["invalid", "not_found", "conflict"] as const;

export type ErrorKind = (typeof errorKinds)[number];

export class DomainError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly kind: ErrorKind = "conflict",
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export function isDomainError(value: unknown): value is DomainError {
  return value instanceof DomainError;
}
