import { createAssignment } from "@/lib/assignments";
import { SKILLS, type Level, type SkillCode } from "@/lib/mastery";
import { UUID } from "@/lib/uuid";
import { badRequest, done, withTeacher } from "@/lib/teacher-api";

// Назначить навык и уровень классу (studentId: null) или одному ученику.
export async function POST(request: Request) {
  return withTeacher(request, async ({ classId, studentId, skill, level }) => {
    if (typeof classId !== "string" || !UUID.test(classId)) return badRequest();
    if (studentId !== null && (typeof studentId !== "string" || !UUID.test(studentId))) return badRequest();
    if (!(SKILLS as readonly unknown[]).includes(skill) || ![1, 2, 3].includes(level as number)) return badRequest();

    const result = await createAssignment({ classId, studentId, skill: skill as SkillCode, level: level as Level });
    return result.ok ? done() : Response.json({ error: result.reason }, { status: 404 });
  });
}
