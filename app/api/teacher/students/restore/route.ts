import { restoreStudent, UUID } from "@/lib/teacher";
import { badRequest, done, notFound, withTeacher } from "@/lib/teacher-api";

// Вернуть исключённого ученика: снова входит на сайт и в расчёты.
export async function POST(request: Request) {
  return withTeacher(request, async ({ studentId }) => {
    if (typeof studentId !== "string" || !UUID.test(studentId)) return badRequest();
    return (await restoreStudent(studentId)) ? done() : notFound();
  });
}
