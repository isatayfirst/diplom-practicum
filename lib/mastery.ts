// Освоение навыков: только чистые функции, без базы и без Next. Проверяются в tests/mastery.test.mjs.
//
// Правило (утверждено автором 15.12 и 22.12.2026):
// - уровень освоен, если из последних 3 новых задач уровня 2 решены верно с первой попытки без подсказки;
// - если на уровне меньше 3 задач, верно с первой попытки без подсказки должны быть решены все;
// - уровень без задач не показывается;
// - перепрохождение на статус не влияет: считается только первая попытка по каждой задаче;
// - текстовый вывод засчитывается после оценки учителя, только при балле 2.

export const SKILLS = ["N1", "N2", "N3", "N4", "N5", "N6", "N7"] as const;
export type SkillCode = (typeof SKILLS)[number];
export type Level = 1 | 2 | 3;

export const WINDOW = 3;
export const REQUIRED = 2;
export const PRACTICE_SIZE = 3;
export const STUCK_RUN = 3;
export const STREAK_BADGE = 3;

export type MasteryTask = {
  id: string;
  order_no: number;
  block: number | null;
  skill_code: SkillCode | null;
  level: Level | null;
};

export type MasteryAttempt = {
  id: string;
  task_id: string;
  is_correct: boolean | null; // null: текстовый вывод
  first_attempt: boolean;
  hint_used: boolean;
  retake: boolean;
  created_at: string;
};

export type LevelState = {
  level: Level;
  total: number;
  tried: number;
  solved: number;
  // верно с первой попытки без подсказки
  credited: number;
  mastered: boolean;
};

export type SkillState = {
  skill: SkillCode;
  levels: LevelState[];
  // самый высокий освоенный уровень, 0 — ни одного
  masteredLevel: 0 | Level;
  started: boolean;
};

const byTime = (a: MasteryAttempt, b: MasteryAttempt) =>
  a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id);

// Итог новой задачи: true — засчитана, false — нет, null — вывод ещё ждёт учителя.
type Outcome = { taskId: string; at: string; credited: boolean | null };

export function outcomes(attempts: readonly MasteryAttempt[], scores: ReadonlyMap<string, number>): Map<string, Outcome> {
  const sorted = [...attempts].sort(byTime);
  const result = new Map<string, Outcome>();
  for (const attempt of sorted) {
    if (attempt.is_correct !== null) {
      if (attempt.first_attempt) {
        result.set(attempt.task_id, {
          taskId: attempt.task_id,
          at: attempt.created_at,
          credited: attempt.is_correct && !attempt.hint_used,
        });
      }
      continue;
    }
    // Вывод: учитель оценивает последнюю отправку, а место в ряду задаёт первая.
    const before = result.get(attempt.task_id);
    const score = scores.get(attempt.id);
    result.set(attempt.task_id, {
      taskId: attempt.task_id,
      at: before?.at ?? attempt.created_at,
      credited: score === undefined ? null : score === 2 && !attempt.hint_used,
    });
  }
  return result;
}

// Решена: верный ответ в любой попытке или оценённый вывод.
export function solvedTaskIds(attempts: readonly MasteryAttempt[], scores: ReadonlyMap<string, number>, since = ""): Set<string> {
  const solved = new Set<string>();
  for (const attempt of attempts) {
    if (since && attempt.created_at <= since) continue;
    if (attempt.is_correct === true || (attempt.is_correct === null && scores.has(attempt.id))) solved.add(attempt.task_id);
  }
  return solved;
}

export function isMastered(total: number, results: readonly boolean[]): boolean {
  if (total === 0) return false;
  if (total < WINDOW) return results.length === total && results.every(Boolean);
  const recent = results.slice(-WINDOW);
  return recent.length === WINDOW && recent.filter(Boolean).length >= REQUIRED;
}

export function skillStates(
  tasks: readonly MasteryTask[],
  attempts: readonly MasteryAttempt[],
  scores: ReadonlyMap<string, number>,
): SkillState[] {
  const outcomeOf = outcomes(attempts, scores);
  const solved = solvedTaskIds(attempts, scores);

  return SKILLS.flatMap((skill): SkillState[] => {
    const levels = ([1, 2, 3] as const).flatMap((level): LevelState[] => {
      const own = tasks.filter((task) => task.skill_code === skill && task.level === level);
      if (own.length === 0) return [];
      const done = own
        .flatMap((task) => outcomeOf.get(task.id) ?? [])
        .sort((a, b) => a.at.localeCompare(b.at) || a.taskId.localeCompare(b.taskId));
      const results = done.flatMap((item) => (item.credited === null ? [] : [item.credited]));
      return [
        {
          level,
          total: own.length,
          tried: done.length,
          solved: own.filter((task) => solved.has(task.id)).length,
          credited: results.filter(Boolean).length,
          mastered: isMastered(own.length, results),
        },
      ];
    });
    if (levels.length === 0) return [];
    const top = levels.filter((item) => item.mastered).at(-1);
    return [{ skill, levels, masteredLevel: top?.level ?? 0, started: levels.some((item) => item.tried > 0) }];
  });
}

// ---------- что практиковать ----------

export type PracticeTarget = { skill: SkillCode; level: Level };

// Самый слабый навык: меньше всего освоенных уровней; при равенстве — тот, что раньше в списке.
// Уровень — первый неосвоенный, где ещё остались нерешённые задачи.
export function recommend(states: readonly SkillState[]): PracticeTarget | null {
  const open = states.flatMap((state) => {
    const level = state.levels.find((item) => !item.mastered && item.solved < item.total);
    if (!level) return [];
    const share = state.levels.filter((item) => item.mastered).length / state.levels.length;
    return [{ skill: state.skill, level: level.level, share }];
  });
  open.sort((a, b) => a.share - b.share);
  return open.length > 0 ? { skill: open[0].skill, level: open[0].level } : null;
}

// До трёх задач уровня: сначала новые, потом начатые и нерешённые, потом решённые (перепрохождение).
export function practiceSet<T extends MasteryTask>(
  tasks: readonly T[],
  target: PracticeTarget,
  tried: ReadonlySet<string>,
  solved: ReadonlySet<string>,
  size = PRACTICE_SIZE,
): T[] {
  const rank = (task: T) => (solved.has(task.id) ? 2 : tried.has(task.id) ? 1 : 0);
  return tasks
    .filter((task) => task.skill_code === target.skill && task.level === target.level)
    .sort((a, b) => rank(a) - rank(b) || a.order_no - b.order_no)
    .slice(0, size)
    .sort((a, b) => a.order_no - b.order_no);
}

// ---------- серия и застревание ----------

// Серия «верно подряд»: новые задачи, решённые с первой попытки без подсказки.
export function streaks(attempts: readonly MasteryAttempt[], scores: ReadonlyMap<string, number>): { current: number; best: number } {
  const ordered = [...outcomes(attempts, scores).values()]
    .filter((item) => item.credited !== null)
    .sort((a, b) => a.at.localeCompare(b.at) || a.taskId.localeCompare(b.taskId));
  let current = 0;
  let best = 0;
  for (const item of ordered) {
    current = item.credited ? current + 1 : 0;
    best = Math.max(best, current);
  }
  return { current, best };
}

// Навыки, где последние ответы неверны подряд (3 и больше). Перепрохождение не считается.
export function stuckSkills(tasks: readonly MasteryTask[], attempts: readonly MasteryAttempt[]): { skill: SkillCode; run: number }[] {
  const skillOf = new Map(tasks.map((task) => [task.id, task.skill_code]));
  const runs = new Map<SkillCode, number>();
  for (const attempt of [...attempts].sort(byTime)) {
    const skill = skillOf.get(attempt.task_id);
    if (!skill || attempt.is_correct === null || attempt.retake) continue;
    runs.set(skill, attempt.is_correct ? 0 : (runs.get(skill) ?? 0) + 1);
  }
  return SKILLS.flatMap((skill) => {
    const run = runs.get(skill) ?? 0;
    return run >= STUCK_RUN ? [{ skill, run }] : [];
  });
}

// Значок блока: решены все задачи блока.
export function blockProgress(tasks: readonly MasteryTask[], solved: ReadonlySet<string>): { block: number; total: number; solved: number }[] {
  const blocks = [...new Set(tasks.flatMap((task) => (task.block === null ? [] : [task.block])))].sort((a, b) => a - b);
  return blocks.map((block) => {
    const own = tasks.filter((task) => task.block === block);
    return { block, total: own.length, solved: own.filter((task) => solved.has(task.id)).length };
  });
}
