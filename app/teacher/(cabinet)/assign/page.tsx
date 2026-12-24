import type { Metadata } from "next";
import AssignForm from "@/components/teacher/AssignForm";
import CancelAssignment from "@/components/teacher/CancelAssignment";
import { assignmentState, listAssignments, type AssignmentRow } from "@/lib/assignments";
import { SKILLS, type Level, type SkillCode } from "@/lib/mastery";
import { getT } from "@/lib/messages";
import { loadClassPage, PageNotice } from "@/lib/teacher-page";
import { skillOptions } from "@/lib/teacher-skills";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.assign.title") };
}

type Query = { class?: string; skill?: string; level?: string; student?: string };

async function loadRows(classId: string): Promise<AssignmentRow[] | null> {
  try {
    return await listAssignments(classId);
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function AssignPage({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams;
  const page = await loadClassPage(query.class);
  if (page.kind !== "ok") return <PageNotice title="teacher.assign.title" kind={page.kind} />;
  const { cls, data } = page;
  if (cls.studyGroup === "control") return <PageNotice title="teacher.assign.title" kind="control" />;
  const all = await loadRows(cls.id);
  if (!all) return <PageNotice title="teacher.assign.title" kind="error" />;

  const t = await getT();
  const active = data.students.filter((student) => student.status === "active");
  const rows = all.filter((row) => row.student_id === null || active.some((student) => student.id === row.student_id));
  const options = skillOptions(data);
  // Навык, уровень и ученик могут прийти готовыми из «Итогов»; незнакомые значения отбрасываются.
  const skill = options.some((option) => option.skill === query.skill) ? (query.skill as SkillCode) : undefined;
  const level = [1, 2, 3].includes(Number(query.level)) ? (Number(query.level) as Level) : undefined;
  const studentId = active.find((student) => String(student.number) === query.student)?.id ?? null;

  const lines = rows
    .map((row) => {
      const target = active.filter((student) => row.student_id === null || student.id === row.student_id);
      const states = target.map((student) =>
        assignmentState(row, data.tasks, data.attempts.filter((attempt) => attempt.student_id === student.id), data.scores),
      );
      return {
        row,
        number: row.student_id ? target[0].number : null,
        done: states.filter((state) => state.done >= state.need).length,
        total: target.length,
        single: row.student_id ? states[0] : null,
      };
    })
    .sort((a, b) => (a.number ?? 0) - (b.number ?? 0));

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <h1>{t("teacher.assign.title")}</h1>
        <p className="lead">{t("teacher.assign.lead", { label: cls.label })}</p>
      </header>

      <section className="t-panel" aria-labelledby="new-assign">
        <h2 id="new-assign">{t("teacher.assign.new")}</h2>
        {options.length === 0 ? (
          <p className="t-muted">{t("home.empty")}</p>
        ) : (
          <AssignForm
            key={`${cls.id}-${skill}-${level}-${studentId}`}
            classId={cls.id}
            options={options}
            students={active.map(({ id, number }) => ({ id, number }))}
            initial={{ studentId, skill, level }}
          />
        )}
        <p className="t-muted">{t("teacher.assign.note")}</p>
      </section>

      <section className="t-panel" aria-labelledby="active-assign">
        <h2 id="active-assign">{t("teacher.assign.active")}</h2>
        {lines.length === 0 ? (
          <p className="t-muted">{t("teacher.assign.empty")}</p>
        ) : (
          <ul className="t-rows">
            {lines.map((line) => {
              const target = line.number === null ? t("teacher.assign.wholeClass") : t("common.studentNumber", { number: line.number });
              return (
                <li key={line.row.id} className="t-row" data-assignment={line.number ?? "class"}>
                  <div className="t-switch-text">
                    <strong>
                      {target}: {t(`skills.${line.row.skill_code}`)}
                    </strong>
                    <p className="t-muted">
                      {t(`level.${line.row.level}`)} ·{" "}
                      {line.single
                        ? t("teacher.assign.progress", { done: line.single.done, need: line.single.need })
                        : t("teacher.assign.classProgress", { done: line.done, total: line.total })}
                    </p>
                  </div>
                  <CancelAssignment id={line.row.id} label={t("teacher.assign.cancelLabel", { target })} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="t-panel" aria-labelledby="skills-about">
        <h2 id="skills-about">{t("teacher.assign.about")}</h2>
        <ul className="t-rows">
          {SKILLS.filter((code) => options.some((option) => option.skill === code)).map((code) => (
            <li key={code} className="t-row">
              <span>
                <strong>{t(`skills.${code}`)}</strong>
                <br />
                <span className="t-muted">{t(`skillAbout.${code}`)}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="t-muted">{t("skills.ruleMain")}</p>
      </section>
    </main>
  );
}
