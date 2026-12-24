import "server-only";
import { createHash } from "node:crypto";
import type { Level, SkillCode } from "@/lib/mastery";
import { createServerClient } from "@/lib/db";

export type AnswerType = "number" | "choice" | "text";

export type TaskListItem = {
  id: string;
  order_no: number;
  code: string | null; // «1.4»: номер, который видит ученик
  block: number | null;
  skill_code: SkillCode | null;
  level: Level | null;
  statement_kk: string;
  answer_type: AnswerType;
};

export type ChartConfig = { type: "bar" | "line"; label: number; value: number };

export type TaskDetail = TaskListItem & {
  dataset_id: string | null;
  options: string[] | null;
  chart: ChartConfig | null;
  has_hint: boolean;
};

export type Dataset = {
  label: string;
  name: string;
  source_url: string | null;
  snapshot_date: string | null;
  data: { columns: string[]; rows: string[][] };
};

const MAX_ORDER_NO = 2147483647;
const LIST_FIELDS = "id, order_no, code, block, skill_code, level, statement_kk, answer_type";

// order_no в базе имеет тип integer: большее число дало бы ошибку запроса, а не 404.
export function isOrderNo(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) > 0 && Number(value) <= MAX_ORDER_NO;
}

export function taskCode(task: { code: string | null; order_no: number }): string {
  return task.code ?? String(task.order_no);
}

// tasks_public отдаёт только действующие задачи и не содержит эталонов, кодов ошибок и подсказок.
export async function getTasks(): Promise<TaskListItem[]> {
  const { data, error } = await createServerClient()
    .from("tasks_public")
    .select(LIST_FIELDS)
    .order("order_no")
    .returns<TaskListItem[]>();

  if (error) throw new Error(`tasks_public: ${error.code}`);
  return data;
}

export async function getTask(orderNo: number): Promise<TaskDetail | null> {
  const { data, error } = await createServerClient()
    .from("tasks_public")
    .select(`${LIST_FIELDS}, dataset_id, options, chart, has_hint`)
    .eq("order_no", orderNo)
    .returns<TaskDetail[]>()
    .maybeSingle();

  if (error) throw new Error(`tasks_public: ${error.code}`);
  return data;
}

export async function getDataset(id: string): Promise<Dataset | null> {
  const { data, error } = await createServerClient()
    .from("datasets")
    .select("label, name, source_url, snapshot_date, data")
    .eq("id", id)
    .returns<Dataset[]>()
    .maybeSingle();

  if (error) throw new Error(`datasets: ${error.code}`);
  return data;
}

// Порядок вариантов у каждого ученика свой, но при обновлении страницы не меняется.
export function shuffleOptions(options: string[], seed: string): string[] {
  const key = (option: string) => createHash("sha256").update(`${seed}|${option}`).digest("hex");
  return [...options].sort((a, b) => key(a).localeCompare(key(b)));
}

// Условия по коду задачи: учителю при проверке выводов.
export async function getTaskStatements(): Promise<Map<string, string>> {
  return new Map((await getTasks()).map((task) => [taskCode(task), task.statement_kk]));
}
