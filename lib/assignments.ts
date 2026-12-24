import "server-only";
import { createServerClient } from "@/lib/db";
import { practiceSet, solvedTaskIds, type Level, type MasteryAttempt, type MasteryTask, type SkillCode } from "@/lib/mastery";

export type AssignmentRow = {
  id: string;
  class_id: string;
  student_id: string | null;
  skill_code: SkillCode;
  level: Level;
  created_at: string;
};

// Действующие назначения класса: общее и личные.
export async function listAssignments(classId: string): Promise<AssignmentRow[]> {
  const { data, error } = await createServerClient()
    .from("assignments")
    .select("id, class_id, student_id, skill_code, level, created_at")
    .eq("class_id", classId)
    .is("cancelled_at", null)
    .order("created_at", { ascending: false })
    .returns<AssignmentRow[]>();
  if (error) throw new Error(`assignments: ${error.code}`);
  return data;
}

export type AssignmentState = { skill: SkillCode; level: Level; done: number; need: number; remaining: MasteryTask[] };

// Назначение выполнено, когда после него верно решены 3 задачи уровня (или все, если их меньше).
// Решённые раньше задачи тоже можно зачесть, перепройдя их.
export function assignmentState(
  assignment: Pick<AssignmentRow, "skill_code" | "level" | "created_at">,
  tasks: readonly MasteryTask[],
  attempts: readonly MasteryAttempt[],
  scores: ReadonlyMap<string, number>,
): AssignmentState {
  const target = { skill: assignment.skill_code, level: assignment.level };
  const own = tasks.filter((task) => task.skill_code === target.skill && task.level === target.level);
  const since = solvedTaskIds(attempts, scores, assignment.created_at);
  const need = Math.min(3, own.length);
  const done = Math.min(need, own.filter((task) => since.has(task.id)).length);
  const left = own.filter((task) => !since.has(task.id));
  const tried = new Set(attempts.map((attempt) => attempt.task_id));
  return { ...target, done, need, remaining: practiceSet(left, target, tried, solvedTaskIds(attempts, scores), need - done) };
}

// Личное назначение важнее классного; выполненное уступает место следующему.
export function activeAssignment(
  rows: readonly AssignmentRow[],
  studentId: string,
  tasks: readonly MasteryTask[],
  attempts: readonly MasteryAttempt[],
  scores: ReadonlyMap<string, number>,
): AssignmentState | null {
  const own = rows.filter((row) => row.student_id === studentId);
  const common = rows.filter((row) => row.student_id === null);
  for (const row of [...own, ...common]) {
    const state = assignmentState(row, tasks, attempts, scores);
    if (state.need > 0 && state.done < state.need) return state;
  }
  return null;
}

export type AssignResult = { ok: true } | { ok: false; reason: "not_found" | "no_tasks" };

// Новое назначение заменяет прежнее для той же цели (класс или ученик).
export async function createAssignment(row: {
  classId: string;
  studentId: string | null;
  skill: SkillCode;
  level: Level;
}): Promise<AssignResult> {
  const db = createServerClient();
  const { count, error: taskError } = await db
    .from("tasks_public")
    .select("id", { count: "exact", head: true })
    .eq("skill_code", row.skill)
    .eq("level", row.level);
  if (taskError) throw new Error(`tasks_public: ${taskError.code}`);
  if (!count) return { ok: false, reason: "no_tasks" };

  // Контрольному классу задания не назначаются.
  const { data: cls, error: classError } = await db
    .from("classes")
    .select("id")
    .eq("id", row.classId)
    .eq("study_group", "experimental")
    .maybeSingle();
  if (classError) throw new Error(`classes: ${classError.code}`);
  if (!cls) return { ok: false, reason: "not_found" };

  if (row.studentId) {
    const { data, error } = await db
      .from("students")
      .select("id")
      .eq("id", row.studentId)
      .eq("class_id", row.classId)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw new Error(`students: ${error.code}`);
    if (!data) return { ok: false, reason: "not_found" };
  }

  const active = db
    .from("assignments")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("class_id", row.classId)
    .is("cancelled_at", null);
  const { error: cancelError } = await (row.studentId ? active.eq("student_id", row.studentId) : active.is("student_id", null));
  if (cancelError) throw new Error(`assignments: ${cancelError.code}`);

  const { error } = await db
    .from("assignments")
    .insert({ class_id: row.classId, student_id: row.studentId, skill_code: row.skill, level: row.level });
  if (error) throw new Error(`assignments: ${error.code}`);
  return { ok: true };
}

export async function cancelAssignment(id: string): Promise<boolean> {
  const { data, error } = await createServerClient()
    .from("assignments")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", id)
    .is("cancelled_at", null)
    .select("id");
  if (error) throw new Error(`assignments: ${error.code}`);
  return data.length === 1;
}
