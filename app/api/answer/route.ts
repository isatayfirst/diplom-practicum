import { getAnswerKey, recordAttempt } from "@/lib/answers";
import { matchError, verdictOf } from "@/lib/check";
import { withLearner } from "@/lib/student-api";
import { isOrderNo } from "@/lib/tasks";

const MAX_TIME_SPENT_MS = 24 * 60 * 60 * 1000;

function parseTimeSpent(value: unknown): number | null {
  const valid = Number.isInteger(value) && Number(value) >= 0 && Number(value) <= MAX_TIME_SPENT_MS;
  return valid ? Number(value) : null;
}

// Ответ: вердикт; после неверного — код типичной ошибки (без эталона); после верного — объяснение.
export async function POST(request: Request) {
  return withLearner(request, "answer", async (studentId, { orderNo, answer, timeSpentMs }) => {
    if (!isOrderNo(orderNo)) return Response.json({ error: "bad_request" }, { status: 400 });

    const key = await getAnswerKey(orderNo);
    if (!key) return Response.json({ error: "not_found" }, { status: 404 });

    const verdict = verdictOf(key, answer);
    if (verdict === "invalid_format") return Response.json({ verdict });

    const errorCode = verdict === "incorrect" ? matchError(key, String(answer)) : null;
    // Если запись не удалась, ошибка уходит в withLearner и вердикт не показывается.
    await recordAttempt({
      student_id: studentId,
      task_id: key.id,
      answer_raw: String(answer),
      is_correct: verdict === "teacher" ? null : verdict === "correct",
      time_spent_ms: parseTimeSpent(timeSpentMs),
      error_code: errorCode,
    });
    return Response.json({ verdict, errorCode, explain: verdict === "correct" ? key.explain_kk : null });
  });
}
