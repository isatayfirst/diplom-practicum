import { scoreProject } from "@/lib/projects";
import { UUID } from "@/lib/uuid";
import { badRequest, done, withTeacher } from "@/lib/teacher-api";

// Оценка работы «Менің деректерім»: 0, 1 или 2 за ту версию, которую учитель видел.
export async function POST(request: Request) {
  return withTeacher(request, async ({ id, submittedAt, score }) => {
    if (typeof id !== "string" || !UUID.test(id)) return badRequest();
    if (typeof submittedAt !== "string" || Number.isNaN(Date.parse(submittedAt))) return badRequest();
    if (score !== 0 && score !== 1 && score !== 2) return badRequest();
    return (await scoreProject(id, submittedAt, score)) ? done() : Response.json({ error: "stale" }, { status: 409 });
  });
}
