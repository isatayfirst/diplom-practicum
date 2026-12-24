import "server-only";
import type { ReactNode } from "react";
import { getT } from "@/lib/messages";
import type { MessageKey } from "@/lib/t";
import { listClasses, loadClassData, requireTeacherPage, type ClassData, type ClassInfo } from "@/lib/teacher";
import { pickClass } from "@/lib/teacher-view";

export type ClassPage = { kind: "ok"; cls: ClassInfo; data: ClassData } | { kind: "none" } | { kind: "error" };

// Общее начало страниц кабинета: вход учителя, класс из ?class=, данные класса.
export async function loadClassPage(code: string | undefined): Promise<ClassPage> {
  await requireTeacherPage();
  try {
    const cls = pickClass(await listClasses(), code);
    return cls ? { kind: "ok", cls, data: await loadClassData(cls.id, cls.studyGroup) } : { kind: "none" };
  } catch (error) {
    console.error(error);
    return { kind: "error" };
  }
}

// Страница без данных: классов нет или база не ответила.
export async function PageNotice({ title, kind }: { title: MessageKey; kind: "none" | "error" | "control" }) {
  const t = await getT();
  return (
    <main id="content" tabIndex={-1} className="t-main">
      <h1>{t(title)}</h1>
      <p className={kind === "error" ? "notice notice-error" : "notice"} role={kind === "error" ? "alert" : undefined}>
        {t(kind === "error" ? "teacher.error" : kind === "none" ? "teacher.noClasses" : "teacher.controlOnlyTests")}
        {kind === "none" && (
          <>
            {" "}
            <a href="/teacher/classes">{t("teacher.classes.goCreate")}</a>
          </>
        )}
      </p>
    </main>
  );
}

export function Card({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="t-card">
      <div className="t-card-label">{label}</div>
      <div className="t-card-value">{value}</div>
      {children}
    </div>
  );
}
