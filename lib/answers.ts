import "server-only";
import type { ErrorCode, KeyFields } from "@/lib/check";
import { createServerClient } from "@/lib/db";

type AnswerKey = KeyFields & { id: string; explain_kk: string | null };

// Эталоны читаются только здесь. Наружу уходят вердикт, код типичной ошибки
// и, после верного ответа, объяснение. Скрытые задачи недоступны.
export async function getAnswerKey(orderNo: number): Promise<AnswerKey | null> {
  const { data, error } = await createServerClient()
    .from("tasks")
    .select("id, answer_type, options, correct_value, tolerance, correct_option, option_errors, wrong_values, explain_kk")
    .eq("order_no", orderNo)
    .eq("active", true)
    .returns<AnswerKey[]>()
    .maybeSingle();

  if (error) throw new Error(`tasks: ${error.code}`);
  return data;
}

type Attempt = {
  student_id: string;
  task_id: string;
  answer_raw: string;
  // null: вывод, его оценивает учитель.
  is_correct: boolean | null;
  time_spent_ms: number | null;
  error_code: ErrorCode | null;
};

// Признаки «первая», «с подсказкой», «перепрохождение» ставит триггер в базе.
export async function recordAttempt(attempt: Attempt): Promise<void> {
  const { error } = await createServerClient().from("attempts").insert(attempt);
  if (error) throw new Error(`attempts: ${error.code}`);
}

export type TaskProgress = {
  solved: boolean;
  textSent: boolean;
  // подсказка видна сразу, если ученик её уже открывал
  hint: string | null;
  // объяснение — только если задача уже решена
  explain: string | null;
};

export async function getTaskProgress(studentId: string, taskId: string): Promise<TaskProgress> {
  const db = createServerClient();
  const [attempts, opened, texts] = await Promise.all([
    db
      .from("attempts")
      .select("is_correct")
      .eq("student_id", studentId)
      .eq("task_id", taskId)
      .order("is_correct", { ascending: false, nullsFirst: false })
      .returns<{ is_correct: boolean | null }[]>(),
    db.from("hint_views").select("task_id").eq("student_id", studentId).eq("task_id", taskId).maybeSingle(),
    db.from("tasks").select("hint_kk, explain_kk").eq("id", taskId).maybeSingle<{ hint_kk: string | null; explain_kk: string | null }>(),
  ]);
  for (const [name, result] of Object.entries({ attempts, opened, texts })) {
    if (result.error) throw new Error(`${name}: ${result.error.code}`);
  }
  const solved = attempts.data!.some((row) => row.is_correct === true);
  return {
    solved,
    textSent: attempts.data!.some((row) => row.is_correct === null),
    hint: opened.data ? (texts.data?.hint_kk ?? null) : null,
    explain: solved ? (texts.data?.explain_kk ?? null) : null,
  };
}

// Открыть подсказку: сначала запись в базу, потом текст. Без записи подсказка не показывается.
export async function openHint(studentId: string, orderNo: number): Promise<string | null> {
  const db = createServerClient();
  const { data, error } = await db
    .from("tasks")
    .select("id, hint_kk")
    .eq("order_no", orderNo)
    .eq("active", true)
    .maybeSingle<{ id: string; hint_kk: string | null }>();
  if (error) throw new Error(`tasks: ${error.code}`);
  if (!data?.hint_kk) return null;

  const { error: saveError } = await db
    .from("hint_views")
    .upsert({ student_id: studentId, task_id: data.id }, { onConflict: "student_id,task_id", ignoreDuplicates: true });
  if (saveError) throw new Error(`hint_views: ${saveError.code}`);
  return data.hint_kk;
}
