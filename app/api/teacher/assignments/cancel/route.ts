import { cancelAssignment } from "@/lib/assignments";
import { UUID } from "@/lib/uuid";
import { badRequest, done, notFound, withTeacher } from "@/lib/teacher-api";

// Снять назначение: ученики снова видят автоматическую рекомендацию.
export async function POST(request: Request) {
  return withTeacher(request, async ({ id }) => {
    if (typeof id !== "string" || !UUID.test(id)) return badRequest();
    return (await cancelAssignment(id)) ? done() : notFound();
  });
}
