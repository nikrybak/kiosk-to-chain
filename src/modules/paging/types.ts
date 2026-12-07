export type Page<T> = {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
};

export type PageRequest = {
  readonly cursor: string | null;
  readonly limit: number;
};
