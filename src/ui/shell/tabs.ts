export const tabs = [
  { id: "game", label: "Игра", short: "Игра" },
  { id: "products", label: "Товары", short: "Товары" },
  { id: "operations", label: "Операции", short: "Журнал" },
  { id: "report", label: "Отчёт и сверка", short: "Отчёт" },
  { id: "automation", label: "Автоматизация", short: "Правила" },
  { id: "adaptation", label: "Адаптация", short: "Спрос" },
  { id: "growth", label: "Развитие", short: "Рост" },
] as const;

export type TabId = (typeof tabs)[number]["id"];
