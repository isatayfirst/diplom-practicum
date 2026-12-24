import { parseProject, projectProblem } from "@/lib/project-rules";
import { createProject } from "@/lib/projects";
import { withLearner } from "@/lib/student-api";

// Новая работа «Менің деректерім»: черновик или сразу отправка учителю.
export async function POST(request: Request) {
  return withLearner(request, "project", async (studentId, body) => {
    const fields = parseProject(body);
    const submit = body.submit === true;
    if (!fields || projectProblem(fields, submit)) return Response.json({ error: "bad_request" }, { status: 400 });

    const id = await createProject(studentId, fields, submit);
    return id ? Response.json({ id }) : Response.json({ error: "limit" }, { status: 409 });
  });
}
