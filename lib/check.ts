// Проверка ответа и распознавание типичной ошибки: чистые функции, вызываются только на сервере.
export type Verdict = "correct" | "incorrect" | "invalid_format" | "teacher";

export const MAX_TEXT_LENGTH = 2000;

// Коды типичных ошибок. Тексты для ученика и учителя: messages, ключи error.<код>.*
export const ERROR_CODES = [
  "neighbor_row", "wrong_column", "upper_bound", "empty_cell", "comparison", "last_row", "first_row",
  "multiply_not_divide", "percent_as_number", "percent_growth", "percent_vs_point", "wrong_base",
  "absolute_as_percent", "operation_order", "wrong_operation", "missing_factor", "max_min_swap",
  "skipped_rows", "sum_not_average", "one_function", "reversed_difference", "wrong_divisor",
  "wrong_condition", "no_condition", "rounding",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type KeyFields = {
  answer_type: "number" | "choice" | "text";
  options: string[] | null;
  correct_value: number | null;
  tolerance: number | null;
  correct_option: string | null;
  option_errors: Record<string, string> | null;
  wrong_values: { value: number; error: string }[] | null;
};

// Школьник может написать «67 657,5»: пробелы (и неразрывные) убираются, минус бывает типографский.
export function parseNumber(answer: string): number | null {
  const text = answer.replace(/[\s\u00a0\u202f]/g, "").replace("−", "-");
  if (!/^[+-]?(\d+([.,]\d*)?|[.,]\d+)$/.test(text)) return null;
  const value = Number(text.replace(",", "."));
  return Number.isFinite(value) ? value : null;
}

// Округление убирает шум двоичных дробей: 2,26 − 2,25 должно быть ровно 0,01.
function within(a: number, b: number, tolerance: number): boolean {
  return Number(Math.abs(a - b).toFixed(9)) <= tolerance;
}

export function verdictOf(key: KeyFields, answer: unknown): Verdict {
  if (typeof answer !== "string") return "invalid_format";

  if (key.answer_type === "text") {
    return answer.trim() !== "" && answer.length <= MAX_TEXT_LENGTH ? "teacher" : "invalid_format";
  }
  if (key.answer_type === "choice") {
    if (!key.options?.includes(answer)) return "invalid_format";
    return answer === key.correct_option ? "correct" : "incorrect";
  }
  const value = parseNumber(answer);
  if (value === null) return "invalid_format";
  return within(value, Number(key.correct_value), key.tolerance ?? 0) ? "correct" : "incorrect";
}

// Верное число, округлённое сильнее, чем просит условие.
export function closeButRounded(correct: number, answer: string): boolean {
  const value = parseNumber(answer);
  if (value === null) return false;
  const digits = answer.trim().split(/[.,]/)[1]?.length ?? 0;
  return value !== correct && Number(correct.toFixed(Math.min(digits, 10))) === value;
}

// Код типичной ошибки для неверного ответа или null, если ошибка незнакомая.
export function matchError(key: KeyFields, answer: string): ErrorCode | null {
  const known = (code: string | undefined): ErrorCode | null =>
    (ERROR_CODES as readonly string[]).includes(code ?? "") ? (code as ErrorCode) : null;

  if (key.answer_type === "choice") return known(key.option_errors?.[answer]);
  if (key.answer_type !== "number") return null;
  const value = parseNumber(answer);
  if (value === null) return null;
  const match = key.wrong_values?.find((item) => within(value, item.value, key.tolerance ?? 0));
  if (match) return known(match.error);
  return closeButRounded(Number(key.correct_value), answer) ? "rounding" : null;
}
