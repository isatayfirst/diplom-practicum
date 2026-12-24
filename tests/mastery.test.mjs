// Запуск: npm test (node --test, без сторонних пакетов).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  blockProgress, isMastered, practiceSet, recommend, skillStates, solvedTaskIds, streaks, stuckSkills,
} from "../lib/mastery.ts";
import { closeButRounded, matchError, parseNumber, verdictOf } from "../lib/check.ts";

const task = (id, skill, level, order) => ({ id, skill_code: skill, level, order_no: order, block: Number(skill[1]) });
const NONE = new Map();

// Лента ответов: [задача, верно?, подсказка?]; признаки считаются как триггером в базе.
function feed(items) {
  const seen = new Set();
  const solved = new Set();
  return items.map(([taskId, ok, hint = false], index) => {
    const row = {
      id: String(index).padStart(3, "0"), task_id: taskId, is_correct: ok, hint_used: hint,
      first_attempt: !seen.has(taskId), retake: solved.has(taskId),
      created_at: new Date(Date.UTC(2026, 11, 24, 10, index)).toISOString(),
    };
    seen.add(taskId);
    if (ok) solved.add(taskId);
    return row;
  });
}
const five = ["a", "b", "c", "d", "e"].map((id, i) => task(id, "N1", 1, 101 + i));
const level = (tasks, attempts, scores = NONE) => skillStates(tasks, attempts, scores)[0].levels[0];

test("2 из 3 с первой попытки: освоен", () => {
  assert.equal(level(five, feed([["a", true], ["b", false], ["c", true]])).mastered, true);
});
test("двух задач мало, даже если обе верны", () => {
  assert.equal(level(five, feed([["a", true], ["b", true]])).mastered, false);
});
test("берутся последние 3 новые задачи", () => {
  assert.equal(level(five, feed([["a", false], ["b", false], ["c", true], ["d", true]])).mastered, true);
  assert.equal(level(five, feed([["a", true], ["b", true], ["c", false], ["d", false]])).mastered, false);
});
test("подсказка и вторая попытка не засчитываются", () => {
  assert.equal(level(five, feed([["a", true, true], ["b", true], ["c", false], ["c", true]])).mastered, false);
});
test("перепрохождение не понижает и не повышает статус", () => {
  const base = [["a", true], ["b", true], ["c", false]];
  assert.equal(level(five, feed([...base, ["a", false], ["b", false], ["a", false]])).mastered, true);
  const failed = [["a", false], ["b", false], ["c", true]];
  assert.equal(level(five, feed([...failed, ["a", true], ["a", true], ["b", true]])).mastered, false);
});
test("меньше 3 задач на уровне: нужны все", () => {
  const one = [task("x", "N4", 3, 410)];
  assert.equal(level(one, feed([["x", true]])).mastered, true);
  assert.equal(level(one, feed([["x", false], ["x", true]])).mastered, false);
  const two = [task("x", "N4", 3, 409), task("y", "N4", 3, 410)];
  assert.equal(level(two, feed([["x", true]])).mastered, false);
  assert.equal(level(two, feed([["x", true], ["y", true]])).mastered, true);
  assert.equal(isMastered(0, []), false);
});
test("уровень без задач не показывается, навык без задач тоже", () => {
  const states = skillStates([task("a", "N1", 1, 101), task("b", "N1", 2, 107)], [], NONE);
  assert.deepEqual(states.map((s) => s.skill), ["N1"]);
  assert.deepEqual(states[0].levels.map((l) => l.level), [1, 2]);
  assert.equal(states[0].masteredLevel, 0);
});
test("вывод засчитывается только при балле 2 и ждёт оценки", () => {
  const text = [task("t", "N6", 3, 607)];
  const sent = feed([["t", null]]);
  assert.equal(level(text, sent).mastered, false);
  assert.equal(level(text, sent, new Map([["000", 1]])).mastered, false);
  assert.equal(level(text, sent, new Map([["000", 2]])).mastered, true);
});
test("рекомендация: самый слабый навык, первый открытый уровень", () => {
  const tasks = [...five.slice(0, 3), task("p", "N1", 2, 107), task("q", "N2", 1, 201)];
  assert.deepEqual(recommend(skillStates(tasks, [], NONE)), { skill: "N1", level: 1 });
  const done = feed([["a", true], ["b", true], ["c", true]]);
  assert.deepEqual(recommend(skillStates(tasks, done, NONE)), { skill: "N2", level: 1 });
  const all = feed([["a", true], ["b", true], ["c", true], ["q", true], ["p", true]]);
  assert.equal(recommend(skillStates(tasks, all, NONE)), null);
});
test("уровень исчерпан, но не освоен: рекомендация идёт дальше", () => {
  const tasks = [...five.slice(0, 3), task("p", "N1", 2, 107)];
  const rows = feed([["a", false], ["a", true], ["b", false], ["b", true], ["c", true]]);
  assert.deepEqual(recommend(skillStates(tasks, rows, NONE)), { skill: "N1", level: 2 });
});
test("набор практики: новые, потом нерешённые, потом решённые", () => {
  const ids = practiceSet(five, { skill: "N1", level: 1 }, new Set(["a", "b", "c"]), new Set(["a"])).map((t) => t.id);
  assert.deepEqual(ids, ["b", "d", "e"]);
});
test("серия и застревание", () => {
  assert.deepEqual(streaks(feed([["a", true], ["b", true], ["c", true], ["d", false], ["e", true]]), NONE), { current: 1, best: 3 });
  assert.deepEqual(stuckSkills(five, feed([["a", false], ["a", false], ["b", false]])), [{ skill: "N1", run: 3 }]);
  assert.deepEqual(stuckSkills(five, feed([["a", false], ["a", false], ["a", true]])), []);
  // неверное перепрохождение не делает ученика «застрявшим»
  assert.deepEqual(stuckSkills(five, feed([["a", true], ["a", false], ["a", false], ["a", false]])), []);
});
test("прогресс блока и решённые после назначения", () => {
  const rows = feed([["a", true], ["b", true]]);
  assert.deepEqual(blockProgress(five, solvedTaskIds(rows, NONE)), [{ block: 1, total: 5, solved: 2 }]);
  assert.deepEqual([...solvedTaskIds(rows, NONE, rows[0].created_at)], ["b"]);
});

test("число: пробелы, запятая, точка, неразрывный пробел", () => {
  for (const text of ["67 657,5", "67\u00a0657.5", "67\u202f657,5", " 67657,5 "]) assert.equal(parseNumber(text), 67657.5);
  assert.equal(parseNumber("−6,04"), -6.04);
  for (const text of ["", " ", "abc", "1,2,3", "5 5a", "1e5"]) assert.equal(parseNumber(text), null);
});
test("вердикт и код ошибки", () => {
  const key = { answer_type: "number", options: null, correct_option: null, correct_value: 6.04, tolerance: 0.005, option_errors: null, wrong_values: [{ value: 457.09, error: "one_function" }] };
  assert.equal(verdictOf(key, "6,04"), "correct");
  assert.equal(verdictOf(key, "6,05"), "incorrect");
  assert.equal(verdictOf(key, "x"), "invalid_format");
  assert.equal(matchError(key, "457,09"), "one_function");
  assert.equal(matchError(key, "6"), "rounding");
  assert.equal(matchError(key, "9"), null);
  assert.equal(closeButRounded(3, "3,0"), false);
  const choice = { answer_type: "choice", options: ["1", "2"], correct_option: "1", correct_value: null, tolerance: null, option_errors: { 2: "comparison" }, wrong_values: null };
  assert.equal(verdictOf(choice, "2"), "incorrect");
  assert.equal(verdictOf(choice, "3"), "invalid_format");
  assert.equal(matchError(choice, "2"), "comparison");
});
