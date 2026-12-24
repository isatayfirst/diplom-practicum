import "server-only";
import {
  outcomes,
  SKILLS,
  skillStates,
  solvedTaskIds,
  streaks,
  stuckSkills,
  type Level,
  type SkillCode,
  type SkillState,
} from "@/lib/mastery";
import { taskCode } from "@/lib/tasks";
import type { AttemptRow, ClassData, StudentRow } from "@/lib/teacher";

export type ErrorCount = { code: string; count: number };

// Частые типы ошибок. Считаются только неверные ответы с распознанной ошибкой.
export function topErrors(attempts: readonly AttemptRow[], limit = 5): ErrorCount[] {
  const counts = new Map<string, number>();
  for (const attempt of attempts) {
    if (attempt.error_code) counts.set(attempt.error_code, (counts.get(attempt.error_code) ?? 0) + 1);
  }
  return [...counts]
    .map(([code, count]) => ({ code, count }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code))
    .slice(0, limit);
}

export type SkillReportRow = {
  skill: SkillCode;
  levels: { level: Level; mastered: number; percent: number }[];
  // доля новых задач, решённых с первой попытки без подсказки; null: никто ещё не пробовал
  firstTry: number | null;
  topError: string | null;
  // уровень, который стоит назначить классу: первый, освоенный меньше чем половиной
  suggested: Level;
};

export type HelpItem = { number: number; skill: SkillCode; run: number; topError: string | null; level: Level };

export type SkillReport = { students: number; rows: SkillReportRow[]; weakest: SkillReportRow[]; help: HelpItem[] };

export function buildSkillReport(data: ClassData): SkillReport {
  const active = data.students.filter((student) => student.status === "active");
  const skillOf = new Map(data.tasks.map((task) => [task.id, task.skill_code]));
  const perStudent = active.map((student) => {
    const attempts = data.attempts.filter((attempt) => attempt.student_id === student.id);
    return { student, attempts, states: skillStates(data.tasks, attempts, data.scores), results: outcomes(attempts, data.scores) };
  });
  const activeAttempts = perStudent.flatMap((item) => item.attempts);

  const rows = SKILLS.flatMap((skill): SkillReportRow[] => {
    const levels = ([1, 2, 3] as const).filter((level) => data.tasks.some((task) => task.skill_code === skill && task.level === level));
    if (levels.length === 0) return [];
    const results = perStudent
      .flatMap((item) => [...item.results.values()])
      .filter((result) => skillOf.get(result.taskId) === skill && result.credited !== null);
    const report = levels.map((level) => {
      const mastered = perStudent.filter((item) =>
        item.states.find((state) => state.skill === skill)?.levels.find((state) => state.level === level)?.mastered,
      ).length;
      return { level, mastered, percent: active.length > 0 ? Math.round((mastered / active.length) * 100) : 0 };
    });
    return [
      {
        skill,
        levels: report,
        firstTry: results.length > 0 ? results.filter((result) => result.credited).length / results.length : null,
        topError: topErrors(activeAttempts.filter((attempt) => skillOf.get(attempt.task_id) === skill), 1)[0]?.code ?? null,
        suggested: (report.find((item) => item.percent < 50) ?? report[report.length - 1]).level,
      },
    ];
  });

  // Самые слабые: наименьшая доля верных с первой попытки. Навыки, которых никто не пробовал, не судим.
  const weakest = rows
    .filter((row) => row.firstTry !== null && row.firstTry < 0.8)
    .sort((a, b) => a.firstTry! - b.firstTry!)
    .slice(0, 3);

  const help = perStudent
    .flatMap((item) =>
      stuckSkills(data.tasks, item.attempts).map((stuck): HelpItem => {
        const own = item.attempts.filter((attempt) => skillOf.get(attempt.task_id) === stuck.skill);
        const state = item.states.find((row) => row.skill === stuck.skill)!;
        return {
          number: item.student.number,
          skill: stuck.skill,
          run: stuck.run,
          topError: topErrors(own, 1)[0]?.code ?? null,
          level: (state.levels.find((level) => !level.mastered) ?? state.levels[state.levels.length - 1]).level,
        };
      }),
    )
    .sort((a, b) => b.run - a.run || a.number - b.number);

  return { students: active.length, rows, weakest, help };
}

export type TaskLine = {
  code: string;
  skill: SkillCode | null;
  level: Level | null;
  attempts: number;
  solved: boolean;
  firstTry: boolean;
  hint: boolean;
  retakes: number;
  errors: ErrorCount[];
};

export type StudentCard = {
  states: SkillState[];
  solved: number;
  total: number;
  firstTry: number | null;
  hints: number;
  retakes: number;
  streak: { current: number; best: number };
  errors: ErrorCount[];
  lines: TaskLine[];
  attempts: AttemptRow[];
};

export function buildStudentCard(data: ClassData, student: StudentRow): StudentCard {
  const attempts = data.attempts.filter((attempt) => attempt.student_id === student.id);
  const hinted = new Set(data.hints.filter((hint) => hint.student_id === student.id).map((hint) => hint.task_id));
  const solved = solvedTaskIds(attempts, data.scores);
  const results = outcomes(attempts, data.scores);
  const judged = [...results.values()].filter((result) => result.credited !== null);

  const lines = data.tasks.flatMap((task): TaskLine[] => {
    const own = attempts.filter((attempt) => attempt.task_id === task.id);
    if (own.length === 0 && !hinted.has(task.id)) return [];
    return [
      {
        code: taskCode(task),
        skill: task.skill_code,
        level: task.level,
        attempts: own.length,
        solved: solved.has(task.id),
        firstTry: results.get(task.id)?.credited === true,
        hint: hinted.has(task.id),
        retakes: own.filter((attempt) => attempt.retake).length,
        errors: topErrors(own, 2),
      },
    ];
  });

  return {
    states: skillStates(data.tasks, attempts, data.scores),
    solved: solved.size,
    total: data.tasks.length,
    firstTry: judged.length > 0 ? judged.filter((result) => result.credited).length / judged.length : null,
    hints: hinted.size,
    retakes: attempts.filter((attempt) => attempt.retake).length,
    streak: streaks(attempts, data.scores),
    errors: topErrors(attempts),
    lines,
    attempts,
  };
}

// Навыки и уровни, для которых есть задачи: только их можно назначить.
export function skillOptions(data: ClassData): { skill: SkillCode; levels: Level[] }[] {
  return SKILLS.flatMap((skill) => {
    const levels = ([1, 2, 3] as const).filter((level) => data.tasks.some((task) => task.skill_code === skill && task.level === level));
    return levels.length > 0 ? [{ skill, levels }] : [];
  });
}
