// «Менің деректерім» (навык N8): общие для сервера и браузера правила. Без доступа к базе.
import { parseNumber } from "@/lib/check";

export const PROJECT_TOPICS = ["budget", "sport", "other"] as const;
export type ProjectTopic = (typeof PROJECT_TOPICS)[number];

export const MAX_PROJECTS = 5;
export const MIN_ROWS = 3;
export const MAX_ROWS = 31;
export const LIMITS = { title: 80, question: 300, unit: 20, label: 30, conclusion: 2000, value: 1_000_000_000 } as const;

export type ProjectRow = { label: string; value: number };
export type ProjectFields = {
  topic: ProjectTopic;
  title: string;
  question: string;
  unit: string;
  rows: ProjectRow[];
  conclusion: string;
};

export type ProjectProblem = "title" | "rows" | "row" | "question" | "conclusion";

// Значение строки: число от 0 до миллиарда. Диаграмма отрицательных значений не показывает.
export function parseRowValue(text: string): number | null {
  const value = parseNumber(text);
  return value !== null && value >= 0 && value <= LIMITS.value ? value : null;
}

const text = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.trim().length <= max ? value.trim() : null;

// Разбор тела запроса. null: поля не того вида (в обход формы).
export function parseProject(body: Record<string, unknown>): ProjectFields | null {
  const title = text(body.title, LIMITS.title);
  const question = text(body.question, LIMITS.question);
  const unit = text(body.unit, LIMITS.unit);
  const conclusion = text(body.conclusion, LIMITS.conclusion);
  if (title === null || question === null || unit === null || conclusion === null) return null;
  if (!(PROJECT_TOPICS as readonly unknown[]).includes(body.topic)) return null;
  if (!Array.isArray(body.rows) || body.rows.length > MAX_ROWS) return null;

  const rows: ProjectRow[] = [];
  for (const item of body.rows as { label?: unknown; value?: unknown }[]) {
    const label = text(item?.label, LIMITS.label);
    const value = item?.value;
    if (!label || typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > LIMITS.value) return null;
    rows.push({ label, value });
  }
  return { topic: body.topic as ProjectTopic, title, question, unit, rows, conclusion };
}

// Чего не хватает, чтобы отправить учителю. Для черновика нужно только название.
export function projectProblem(fields: ProjectFields, submit: boolean): ProjectProblem | null {
  if (!fields.title) return "title";
  if (!submit) return null;
  if (!fields.question) return "question";
  if (fields.rows.length < MIN_ROWS) return "rows";
  return fields.conclusion ? null : "conclusion";
}
