import type { ConditionDto } from "~/modules/api";

export function goalName(title: string): string {
  return /"([^"]+)"/u.exec(title)?.[1] ?? "Новая точка";
}

export function progressOf(conditions: readonly Pick<ConditionDto, "have" | "need">[]): number {
  return conditions.length === 0
    ? 1
    : Math.min(
        ...conditions.map((item) => (item.need <= 0 ? 1 : Math.min(1, item.have / item.need))),
      );
}
