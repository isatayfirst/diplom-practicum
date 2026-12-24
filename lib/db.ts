import "server-only";
import { createClient } from "@supabase/supabase-js";

// Единственный вход в базу: серверный ключ. У anon нет прав ни на одну таблицу.
// server-only не даст импортировать этот модуль в клиентский код.
export function createServerClient() {
  return createClient(
    new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

type DbResult<T> = { data: T[] | null; error: { code: string } | null };

// База отдаёт не больше 1000 строк за запрос: читаем страницами.
// В сообщение ошибки идёт только код: текст базы может цитировать данные запроса.
export async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<DbResult<T>>,
  label: string,
): Promise<T[]> {
  const size = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) throw new Error(`${label}: ${error.code}`);
    rows.push(...(data ?? []));
    if ((data ?? []).length < size) return rows;
  }
}
