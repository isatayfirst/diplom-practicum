import { CLASS_CODE, createClass, MAX_CLASS_SIZE, MAX_LABEL_LENGTH } from "@/lib/teacher";
import { badRequest, withTeacher } from "@/lib/teacher-api";

// Создать класс и сразу выдать номера с личными кодами. Имён в запросе нет.
export async function POST(request: Request) {
  return withTeacher(request, async ({ code, label, studyGroup, count }) => {
    if (typeof code !== "string" || typeof label !== "string") return badRequest();
    const cleanCode = code.trim().toUpperCase();
    const cleanLabel = label.trim();
    if (!CLASS_CODE.test(cleanCode) || !cleanLabel || cleanLabel.length > MAX_LABEL_LENGTH) return badRequest();
    if (studyGroup !== "experimental" && studyGroup !== "control") return badRequest();
    if (!Number.isInteger(count) || Number(count) < 0 || Number(count) > MAX_CLASS_SIZE) return badRequest();

    const result = await createClass({ code: cleanCode, label: cleanLabel, studyGroup, count: Number(count) });
    return result.ok ? Response.json({ code: result.code }) : Response.json({ error: result.reason }, { status: 409 });
  });
}
