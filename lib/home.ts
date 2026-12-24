import "server-only";
import { activeAssignment, listAssignments } from "@/lib/assignments";
import { createServerClient, fetchAll } from "@/lib/db";
import {
  blockProgress,
  practiceSet,
  recommend,
  skillStates,
  solvedTaskIds,
  STREAK_BADGE,
  streaks,
  type Level,
  type MasteryAttempt,
  type SkillCode,
  type SkillState,
} from "@/lib/mastery";
import { getTasks, type TaskListItem } from "@/lib/tasks";
import { getStudentClass, getTestSummaries, type TestSummary } from "@/lib/tests";

export type TaskState = "solved" | "scored" | "pending" | "tried" | "open";
export type PathTask = TaskListItem & { state: TaskState };

// Что делать дальше: назначение учителя или самый слабый навык.
export type NextStep = {
  source: "teacher" | "auto";
  skill: SkillCode;
  level: Level;
  // номера задач практики, не больше трёх
  orderNos: number[];
  done: number;
  need: number;
};

export type LearnerState = {
  tasks: PathTask[];
  states: SkillState[];
  next: NextStep | null;
  solvedCount: number;
  started: boolean;
  blocks: { block: number; total: number; solved: number }[];
  streak: { current: number; best: number; badge: boolean };
};

// answer_raw сюда не выбираем: странице он не нужен.
async function loadAttempts(studentId: string): Promise<MasteryAttempt[]> {
  const db = createServerClient();
  return fetchAll<MasteryAttempt>(
    (from, to) =>
      db
        .from("attempts")
        .select("id, task_id, is_correct, first_attempt, hint_used, retake, created_at")
        .eq("student_id", studentId)
        .order("id")
        .range(from, to)
        .returns<MasteryAttempt[]>(),
    "attempts",
  );
}

async function loadScores(studentId: string): Promise<Map<string, number>> {
  const { data, error } = await createServerClient()
    .from("text_scores")
    .select("attempt_id, score, attempts!inner(student_id)")
    .eq("attempts.student_id", studentId)
    .returns<{ attempt_id: string; score: number }[]>();
  if (error) throw new Error(`text_scores: ${error.code}`);
  return new Map(data.map((row) => [row.attempt_id, row.score]));
}

export async function getLearnerState(studentId: string, classId: string): Promise<LearnerState> {
  const [tasks, allAttempts, scores, assignments] = await Promise.all([
    getTasks(),
    loadAttempts(studentId),
    loadScores(studentId),
    listAssignments(classId),
  ]);
  // Попытки по скрытым задачам в прогресс не входят.
  const visible = new Set(tasks.map((task) => task.id));
  const attempts = allAttempts.filter((attempt) => visible.has(attempt.task_id));

  const states = skillStates(tasks, attempts, scores);
  const solved = solvedTaskIds(attempts, scores);
  const tried = new Set(attempts.map((attempt) => attempt.task_id));

  // Вывод: считается последняя отправка. Балл странице ученика не передаётся, только факт проверки.
  const latestText = new Map<string, MasteryAttempt>();
  for (const attempt of attempts) {
    if (attempt.is_correct !== null) continue;
    const best = latestText.get(attempt.task_id);
    if (!best || attempt.created_at > best.created_at) latestText.set(attempt.task_id, attempt);
  }
  const path = tasks.map((task): PathTask => {
    const text = latestText.get(task.id);
    const state: TaskState = text
      ? scores.has(text.id) ? "scored" : "pending"
      : solved.has(task.id) ? "solved" : tried.has(task.id) ? "tried" : "open";
    return { ...task, state };
  });

  const assigned = activeAssignment(assignments, studentId, tasks, attempts, scores);
  const target = assigned ? null : recommend(states);
  let next: NextStep | null = null;
  if (assigned) {
    next = {
      source: "teacher",
      skill: assigned.skill,
      level: assigned.level,
      orderNos: assigned.remaining.map((task) => task.order_no),
      done: assigned.done,
      need: assigned.need,
    };
  } else if (target) {
    const waiting = new Set(path.filter((task) => task.state === "pending").map((task) => task.id));
    const set = practiceSet(tasks.filter((task) => !solved.has(task.id) && !waiting.has(task.id)), target, tried, solved);
    if (set.length > 0) {
      next = { source: "auto", ...target, orderNos: set.map((task) => task.order_no), done: 0, need: set.length };
    }
  }

  const streak = streaks(attempts, scores);
  return {
    tasks: path,
    states,
    next,
    solvedCount: path.filter((task) => task.state === "solved" || task.state === "scored").length,
    started: attempts.length > 0,
    blocks: blockProgress(tasks, solved),
    streak: { ...streak, badge: streak.best >= STREAK_BADGE },
  };
}

export type HomeState =
  | { variant: "control"; tests: TestSummary[] }
  | ({ variant: "learner"; tests: TestSummary[] } & LearnerState);

export async function getHomeState(studentId: string): Promise<HomeState> {
  const { classId, studyGroup } = await getStudentClass(studentId);
  // Контрольный класс видит только тесты: задач, навыков и прогресса для него нет.
  if (studyGroup === "control") {
    return { variant: "control", tests: await getTestSummaries(studentId, classId) };
  }
  const [learner, tests] = await Promise.all([getLearnerState(studentId, classId), getTestSummaries(studentId, classId)]);
  return { variant: "learner", tests, ...learner };
}

// Адрес практики: набор задач передаётся в самом адресе, поэтому в базе ничего хранить не нужно.
export function practiceHref(orderNos: readonly number[]): string {
  return orderNos.length > 0 ? `/tasks/${orderNos[0]}?set=${orderNos.join("-")}` : "/";
}
