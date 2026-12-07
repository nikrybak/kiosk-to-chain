export const toastTones = ["gain", "loss", "warn", "rule", "info"] as const;

export type ToastTone = (typeof toastTones)[number];

export type Toast = {
  readonly id: number;
  readonly tone: ToastTone;
  readonly title: string;
  readonly lines: readonly string[];
};

export type NewToast = Omit<Toast, "id">;

export const sceneKinds = [
  "sale",
  "lost",
  "purchase",
  "rule",
  "day",
  "grow",
  "cash",
  "spend",
] as const;

export type SceneKind = (typeof sceneKinds)[number];

export type SceneEvent = {
  readonly id: number;
  readonly kind: SceneKind;
  readonly shopId: number;
  readonly label: string;
};

export type NewSceneEvent = Omit<SceneEvent, "id">;

export type ActionReport = {
  readonly toast: NewToast;
  readonly scene: readonly NewSceneEvent[];
};
