import { addStudents, MAX_CLASS_SIZE, UUID } from "@/lib/teacher";
import { badRequest, done, withTeacher } from "@/lib/teacher-api";

// Добавить в класс один или несколько номеров подряд: номера и личные коды выдаёт сервер.
export async function POST(request: Request) {
  return withTeacher(request, async ({ classId, count = 1 }) => {
    if (typeof classId !== "string" || !UUID.test(classId)) return badRequest();
    if (!Number.isInteger(count) || Number(count) < 1 || Number(count) > MAX_CLASS_SIZE) return badRequest();

    const result = await addStudents(classId, Number(count));
    if (result.ok) return done();
    return Response.json({ error: result.reason }, { status: result.reason === "class_full" ? 409 : 404 });
  });
}
