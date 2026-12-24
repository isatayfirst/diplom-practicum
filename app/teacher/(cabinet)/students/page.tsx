import type { Metadata } from "next";
import { headers } from "next/headers";
import StudentsTable, { type StudentView } from "@/components/teacher/StudentsTable";
import { getT } from "@/lib/messages";
import type { TFn } from "@/lib/t";
import { buildCells, MAX_CLASS_SIZE, type ClassData } from "@/lib/teacher";
import { loadClassPage, PageNotice } from "@/lib/teacher-page";
import { DASH, lastActivity } from "@/lib/teacher-view";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.students.title") };
}

function toView(data: ClassData, control: boolean, t: TFn): StudentView[] {
  const pre = data.tests.find((test) => test.kind === "pretest");
  return data.students.map((student): StudentView => {
    const mine = data.attempts.filter((attempt) => attempt.student_id === student.id);
    const done = buildCells(data.tasks, mine, data.scores).cells.filter((c) => c.state === "solved" || c.state === "scored").length;
    const score = pre?.scores.get(student.id);
    return {
      id: student.id,
      number: student.number,
      code: student.personalCode,
      excluded: student.status === "excluded",
      reason: student.reason,
      pretest: pre && pre.questionCount > 0 && score !== undefined ? t("teacher.ratio", { value: score, total: pre.questionCount }) : DASH,
      tasks: control ? null : t("teacher.ratio", { value: done, total: data.tasks.length }),
      last: control ? null : lastActivity(t, mine),
    };
  });
}

// Адрес сайта на карточке берётся из запроса: у предпросмотра и у рабочего сайта он свой.
async function siteAddress(): Promise<string> {
  const list = await headers();
  return list.get("x-forwarded-host") ?? list.get("host") ?? "";
}

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const page = await loadClassPage((await searchParams).class);
  if (page.kind !== "ok") return <PageNotice title="teacher.students.title" kind={page.kind} />;

  const t = await getT();
  const { cls, data } = page;
  const students = toView(data, cls.studyGroup === "control", t);
  const address = await siteAddress();
  const active = students.filter((student) => !student.excluded);

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header className="no-print">
        <h1>{t("teacher.students.title")}</h1>
        <p className="lead">{t("teacher.students.subtitle", { label: cls.label, count: students.length })}</p>
      </header>

      <section className="t-classcode no-print">
        <div>
          <div className="t-eyebrow">{t("teacher.students.classCode")}</div>
          <div className="t-classcode-value">{cls.code}</div>
          <p>{t("teacher.students.classNote")}</p>
        </div>
      </section>

      <StudentsTable
        classId={cls.id}
        classCode={cls.code}
        students={students}
        showTasks={cls.studyGroup === "experimental"}
        freePlaces={MAX_CLASS_SIZE - students.length}
      />

      {students.length === 0 && <p className="notice no-print">{t("teacher.students.empty")}</p>}
      <p className="t-muted no-print">{t("teacher.students.note")}</p>

      {/* Печатная версия: карточки для разрезания. На экране скрыта, при печати остаётся только она. */}
      <section className="print-only" aria-hidden="true">
        <ul className="t-print-cards">
          {active.map((student) => (
            <li key={student.id} className="t-print-card">
              <strong>
                {cls.label} · {t("common.studentNumber", { number: student.number })}
              </strong>
              <span>{address}</span>
              <span>
                {t("login.classLabel")}: <b className="t-code">{cls.code}</b>
              </span>
              <span>
                {t("login.codeLabel")}: <b className="t-code">{student.code}</b>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
