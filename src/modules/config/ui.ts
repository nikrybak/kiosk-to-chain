export const uiConfig = {
  pageSize: 50,
  maxPageSize: 200,
  searchDebounceMs: 250,
  rowHeight: 44,
  narrowCardPadding: 14,
  narrowCardLine: 38,
  narrowCardColumns: 2,
  overscanRows: 8,
  toastMs: 7_000,
  floaterMs: 1_800,
  truckMs: 2_400,
  nightMs: 900,
  eventsLimit: 30,
  recentDays: 14,
  maxQueueShown: 6,
  maxSearchLength: 60,
  defaultGenerateDays: 30,
  wideBreakpoint: 1024,
  narrowBreakpoint: 640,
} as const;

export const palette = {
  sky: "#cfe8ef",
  skyDeep: "#a7cfdb",
  skyline: "#b9d6de",
  street: "#4a5459",
  pavement: "#c7ccc5",
  curb: "#9aa39b",
  tile: "#3a7d7c",
  tileDark: "#285b5a",
  awning: "#f2c14e",
  awningAlt: "#fbfaf3",
  wood: "#7a5c3e",
  glass: "#e6f4f6",
  ink: "#1f2a30",
  inkSoft: "#4f5d64",
  paper: "#f2f4f0",
  card: "#ffffff",
  line: "#d9dfd8",
  accent: "#2b6f6e",
  accentSoft: "#d7ebe9",
  gain: "#1f7a4a",
  gainSoft: "#dcefe3",
  loss: "#b8323b",
  lossSoft: "#f6dfe0",
  warn: "#9a5a0b",
  warnSoft: "#fbecd2",
  owner: "#6a3fa8",
  ownerSoft: "#ece3f7",
  rule: "#2f5fa3",
  ruleSoft: "#dfe8f6",
  truck: "#2f5fa3",
  night: "#14213d",
} as const;

export type PaletteColor = keyof typeof palette;

export const crowdColors = ["#e07a5f", "#3d405b", "#81b29a", "#5e60ce", "#f4a259", "#2a9d8f"];

export const skinTones = ["#f1c27d", "#e0ac69", "#c68642", "#8d5524", "#ffdbac"];

export const weekdayNames = [
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
  "воскресенье",
];
