import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/session";

// Выход ученика: на общем компьютере следующий ученик не должен попасть в чужой сеанс.
// Обычная форма, работает и без JS. 303: после POST браузер открывает /login запросом GET.
export async function POST(request: Request) {
  (await cookies()).delete(SESSION_COOKIE);
  return NextResponse.redirect(new URL("/login", request.url), 303);
}
