import "server-only";
import { cookies } from "next/headers";
import { allowRequest } from "@/lib/rate-limit";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { InactiveStudentError } from "@/lib/students";
import { getStudentClass } from "@/lib/tests";

// Общая рамка API ученика: сессия, лимит, запрет контрольному классу, ошибки.
// Ученик определяется только по cookie: student_id из тела запроса нигде не читается.
export async function withLearner(
  request: Request,
  limitKey: string,
  handle: (studentId: string, body: Record<string, unknown>) => Promise<Response>,
): Promise<Response> {
  try {
    const studentId = readSession((await cookies()).get(SESSION_COOKIE)?.value);
    if (!studentId) return Response.json({ error: "unauthorized" }, { status: 401 });
    if (!allowRequest(`${limitKey}:${studentId}`)) return Response.json({ error: "rate_limited" }, { status: 429 });

    // Контрольному классу доступны только тесты: класс берётся из базы, ничего не пишется.
    if ((await getStudentClass(studentId)).studyGroup === "control") {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }

    const parsed: unknown = await request.json().catch(() => null);
    const body = (parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}) as Record<string, unknown>;
    return await handle(studentId, body);
  } catch (error) {
    if (error instanceof InactiveStudentError) return Response.json({ error: "unauthorized" }, { status: 401 });
    console.error(error);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}
