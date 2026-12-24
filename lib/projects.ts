import "server-only";
import { createServerClient } from "@/lib/db";
import { MAX_PROJECTS, type ProjectFields } from "@/lib/project-rules";

export type ProjectStatus = "draft" | "submitted" | "scored";

export type Project = ProjectFields & { id: string; status: ProjectStatus; updatedAt: string };

type Row = ProjectFields & { id: string; submitted_at: string | null; scored_at: string | null; updated_at: string };

// Балл здесь не читается: ученик видит только то, что работа проверена.
const FIELDS = "id, topic, title, question, unit, rows, conclusion, submitted_at, scored_at, updated_at";

function toProject({ submitted_at, scored_at, updated_at, ...row }: Row): Project {
  return { ...row, status: scored_at ? "scored" : submitted_at ? "submitted" : "draft", updatedAt: updated_at };
}

export async function listProjects(studentId: string): Promise<Project[]> {
  const { data, error } = await createServerClient()
    .from("own_projects")
    .select(FIELDS)
    .eq("student_id", studentId)
    .order("created_at")
    .returns<Row[]>();
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data.map(toProject);
}

// Чужая работа неотличима от несуществующей.
export async function getProject(studentId: string, id: string): Promise<Project | null> {
  const { data, error } = await createServerClient()
    .from("own_projects")
    .select(FIELDS)
    .eq("student_id", studentId)
    .eq("id", id)
    .maybeSingle<Row>();
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data ? toProject(data) : null;
}

export async function createProject(studentId: string, fields: ProjectFields, submit: boolean): Promise<string | null> {
  const db = createServerClient();
  const { count, error: countError } = await db
    .from("own_projects")
    .select("id", { count: "exact", head: true })
    .eq("student_id", studentId);
  if (countError) throw new Error(`own_projects: ${countError.code}`);
  if ((count ?? 0) >= MAX_PROJECTS) return null;

  const { data, error } = await db
    .from("own_projects")
    .insert({ student_id: studentId, ...fields, submitted_at: submit ? new Date().toISOString() : null })
    .select("id")
    .single<{ id: string }>();
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data.id;
}

// После правки прежняя оценка снимается: учитель видит работу заново.
export async function updateProject(studentId: string, id: string, fields: ProjectFields, submit: boolean): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await createServerClient()
    .from("own_projects")
    .update({ ...fields, submitted_at: submit ? now : null, score: null, scored_at: null, updated_at: now })
    .eq("student_id", studentId)
    .eq("id", id)
    .select("id");
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data.length === 1;
}

// ---------- кабинет учителя ----------

export type ProjectForReview = ProjectFields & {
  id: string;
  studentId: string;
  submittedAt: string;
  score: number | null;
};

export async function listSubmittedProjects(studentIds: string[]): Promise<ProjectForReview[]> {
  if (studentIds.length === 0) return [];
  const { data, error } = await createServerClient()
    .from("own_projects")
    .select("id, student_id, topic, title, question, unit, rows, conclusion, submitted_at, score")
    .in("student_id", studentIds)
    .not("submitted_at", "is", null)
    .order("submitted_at")
    .returns<(ProjectFields & { id: string; student_id: string; submitted_at: string; score: number | null })[]>();
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data.map(({ student_id, submitted_at, ...row }) => ({ ...row, studentId: student_id, submittedAt: submitted_at }));
}

// submittedAt из формы: если ученик успел отправить новую версию, балл не сохраняется.
export async function scoreProject(id: string, submittedAt: string, score: number): Promise<boolean> {
  const { data, error } = await createServerClient()
    .from("own_projects")
    .update({ score, scored_at: new Date().toISOString() })
    .eq("id", id)
    .eq("submitted_at", submittedAt)
    .select("id");
  if (error) throw new Error(`own_projects: ${error.code}`);
  return data.length === 1;
}
