import { parseProject, projectProblem } from "@/lib/project-rules";
import { updateProject } from "@/lib/projects";
import { withLearner } from "@/lib/student-api";
import { UUID } from "@/lib/uuid";

// Сохранить черновик или отправить учителю. Ученик меняет только свои работы.
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return withLearner(request, "project", async (studentId, body) => {
    const fields = parseProject(body);
    const submit = body.submit === true;
    if (!UUID.test(id) || !fields || projectProblem(fields, submit)) {
      return Response.json({ error: "bad_request" }, { status: 400 });
    }
    const saved = await updateProject(studentId, id, fields, submit);
    return saved ? Response.json({ id }) : Response.json({ error: "not_found" }, { status: 404 });
  });
}
