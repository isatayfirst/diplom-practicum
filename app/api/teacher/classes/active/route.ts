import { setClassActive, UUID } from "@/lib/teacher";
import { badRequest, done, notFound, withTeacher } from "@/lib/teacher-api";

// Убрать класс в архив или вернуть его. Данные не удаляются.
export async function POST(request: Request) {
  return withTeacher(request, async ({ classId, active }) => {
    if (typeof classId !== "string" || !UUID.test(classId) || typeof active !== "boolean") return badRequest();
    return (await setClassActive(classId, active)) ? done() : notFound();
  });
}
