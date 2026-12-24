import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { InactiveStudentError, SESSION_END_PATH } from "@/lib/students";
import { getStudentClass } from "@/lib/tests";

export type LearnerContext = { studentId: string; classId: string };

// Общая часть страниц «Навыки» и «Мои данные»: сессия и запрет контрольному классу.
// Контрольный класс уходит на главную, где у него только тесты. null: база не ответила.
export async function requireLearner(): Promise<LearnerContext | null> {
  const studentId = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!studentId) redirect("/login");

  let context: { classId: string; studyGroup: string } | null = null;
  try {
    context = await getStudentClass(studentId);
  } catch (error) {
    if (error instanceof InactiveStudentError) redirect(SESSION_END_PATH);
    console.error(error);
    return null;
  }
  if (context.studyGroup === "control") redirect("/");
  return { studentId, classId: context.classId };
}
