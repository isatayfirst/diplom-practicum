import "server-only";
import { teacherDenied } from "@/lib/teacher";

// Общая рамка API учителя: cookie учителя, разбор тела, ошибки.
export async function withTeacher(
  request: Request,
  handle: (body: Record<string, unknown>) => Promise<Response>,
): Promise<Response> {
  const denied = await teacherDenied();
  if (denied) return denied;
  try {
    const parsed: unknown = await request.json().catch(() => null);
    return await handle((parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}) as Record<string, unknown>);
  } catch (error) {
    console.error(error);
    return Response.json({ error: "server_error" }, { status: 500 });
  }
}

export const badRequest = () => Response.json({ error: "bad_request" }, { status: 400 });
export const notFound = () => Response.json({ error: "not_found" }, { status: 404 });
export const done = () => Response.json({ ok: true });
