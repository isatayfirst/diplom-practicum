import { openHint } from "@/lib/answers";
import { withLearner } from "@/lib/student-api";
import { isOrderNo } from "@/lib/tasks";

// Подсказка: текст отдаётся только по нажатию, факт открытия пишется в базу до ответа.
export async function POST(request: Request) {
  return withLearner(request, "hint", async (studentId, { orderNo }) => {
    if (!isOrderNo(orderNo)) return Response.json({ error: "bad_request" }, { status: 400 });
    const hint = await openHint(studentId, orderNo);
    return hint ? Response.json({ hint }) : Response.json({ error: "not_found" }, { status: 404 });
  });
}
