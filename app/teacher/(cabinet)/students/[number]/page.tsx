import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SkillMap from "@/components/SkillMap";
import AssignForm from "@/components/teacher/AssignForm";
import CancelAssignment from "@/components/teacher/CancelAssignment";
import { assignmentState, listAssignments, type AssignmentRow } from "@/lib/assignments";
import { recommend } from "@/lib/mastery";
import { getT } from "@/lib/messages";
import { listSubmittedProjects, type ProjectForReview } from "@/lib/projects";
import type { MessageKey } from "@/lib/t";
import { Card, loadClassPage, PageNotice } from "@/lib/teacher-page";
import { buildStudentCard, skillOptions } from "@/lib/teacher-skills";
import { buildTestsView, formatPercent, lastActivity } from "@/lib/teacher-view";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ number: string }>; searchParams: Promise<{ class?: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  return { title: (await getT())("teacher.students.one", { number: Number((await params).number) || "" }) };
}

async function loadExtra(classId: string, studentId: string): Promise<{ rows: AssignmentRow[]; projects: ProjectForReview[] } | null> {
  try {
    const [rows, projects] = await Promise.all([listAssignments(classId), listSubmittedProjects([studentId])]);
    return { rows, projects };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function StudentPage({ params, searchParams }: PageProps) {
  const page = await loadClassPage((await searchParams).class);
  if (page.kind !== "ok") return <PageNotice title="teacher.students.title" kind={page.kind} />;

  const { cls, data } = page;
  const number = Number((await params).number);
  const student = data.students.find((item) => item.number === number);
  if (!student) notFound();

  const t = await getT();
  const control = cls.studyGroup === "control";
  const query = `?class=${encodeURIComponent(cls.code)}`;
  const extra = control ? null : await loadExtra(cls.id, student.id);
  if (!control && !extra) return <PageNotice title="teacher.students.title" kind="error" />;

  const card = buildStudentCard(data, student);
  const tests = buildTestsView(data, t).rows.find((row) => row.number === number);
  const error = (code: string) => t(`error.${code}.name` as MessageKey);
  const suggested = recommend(card.states);
  const own = extra?.rows.find((row) => row.student_id === student.id) ?? null;
  const ownState = own ? assignmentState(own, data.tasks, card.attempts, data.scores) : null;
  const options = skillOptions(data);

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <Link className="back-link" href={`/teacher/students${query}`}>
          <span aria-hidden="true">←</span> {t("teacher.students.back")}
        </Link>
        <h1>{t("teacher.students.one", { number })}</h1>
        <p className="lead">
          {cls.label} · {t("teacher.students.col.last")}: {lastActivity(t, card.attempts)}
          {student.status === "excluded" && ` · ${t("teacher.students.statusExcluded")}`}
        </p>
      </header>

      <div className="t-cards">
        {!control && (
          <>
            <Card label={t("teacher.card.solved")} value={t("teacher.ratio", { value: card.solved, total: card.total })} />
            <Card label={t("teacher.skills.firstTry")} value={formatPercent(card.firstTry)} />
            <Card label={t("teacher.card.hints")} value={String(card.hints)} />
            <Card label={t("teacher.card.retakes")} value={String(card.retakes)} />
          </>
        )}
        {tests && (
          <>
            <Card label={t("tests.pretest")} value={tests.values.pretest} />
            <Card label={t("tests.posttest")} value={tests.values.posttest} />
          </>
        )}
      </div>

      {!control && extra && (
        <>
          <section aria-labelledby="student-skills">
            <h2 id="student-skills">{t("skills.mapTitle")}</h2>
            <SkillMap states={card.states} />
          </section>

          <section className="t-panel" aria-labelledby="student-errors">
            <h2 id="student-errors">{t("teacher.student.errors")}</h2>
            {card.errors.length === 0 ? (
              <p className="t-muted">{t("teacher.student.noErrors")}</p>
            ) : (
              <ul className="t-rows">
                {card.errors.map((item) => (
                  <li key={item.code} className="t-row">
                    <span>{error(item.code)}</span>
                    <strong>{t("teacher.student.times", { count: item.count })}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {student.status === "active" && options.length > 0 && (
            <section className="t-panel" aria-labelledby="student-assign">
              <h2 id="student-assign">{t("teacher.assign.title")}</h2>
              <p className="t-muted">
                {suggested
                  ? t("teacher.student.auto", { skill: t(`skills.${suggested.skill}`), level: suggested.level })
                  : t("teacher.student.autoNone")}
              </p>
              {own && ownState && (
                <div className="t-row">
                  <span>
                    <strong>{t(`skills.${own.skill_code}`)}</strong> · {t(`level.${own.level}`)} ·{" "}
                    {t("teacher.assign.progress", { done: ownState.done, need: ownState.need })}
                  </span>
                  <CancelAssignment id={own.id} label={t("teacher.assign.cancelLabel", { target: t("common.studentNumber", { number }) })} />
                </div>
              )}
              <AssignForm
                key={own?.id ?? "none"}
                classId={cls.id}
                options={options}
                initial={{ studentId: student.id, skill: suggested?.skill, level: suggested?.level }}
              />
            </section>
          )}

          <section className="t-heat" aria-labelledby="student-tasks">
            <h2 id="student-tasks">{t("teacher.student.tasks")}</h2>
            {card.lines.length === 0 ? (
              <p className="notice">{t("teacher.student.noTasks")}</p>
            ) : (
              <div className="t-table-wrap" role="region" tabIndex={0} aria-labelledby="student-tasks">
                <table className="t-table" data-table="student-tasks">
                  <thead>
                    <tr>
                      <th scope="col">{t("teacher.student.col.task")}</th>
                      <th scope="col">{t("teacher.assign.skill")}</th>
                      <th scope="col">{t("teacher.student.col.result")}</th>
                      <th scope="col">{t("teacher.student.col.attempts")}</th>
                      <th scope="col">{t("teacher.student.col.help")}</th>
                      <th scope="col">{t("teacher.student.col.errors")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {card.lines.map((line) => (
                      <tr key={line.code}>
                        <th scope="row">{line.code}</th>
                        <td>
                          {line.skill && t(`skills.${line.skill}`)}
                          {line.level && ` · L${line.level}`}
                        </td>
                        <td>
                          <span className={line.solved ? "t-pill t-pill-ok" : "t-pill t-pill-warn"}>
                            {t(line.firstTry ? "teacher.student.first" : line.solved ? "home.status.solved" : "home.status.tried")}
                          </span>
                        </td>
                        <td className="t-num">{line.attempts}</td>
                        <td>
                          {[
                            line.hint ? t("teacher.student.hint") : null,
                            line.retakes > 0 ? t("teacher.student.retake", { count: line.retakes }) : null,
                          ]
                            .filter(Boolean)
                            .join(", ") || "—"}
                        </td>
                        <td className="t-wrap">{line.errors.map((item) => error(item.code)).join(", ") || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="t-panel" aria-labelledby="student-projects">
            <h2 id="student-projects">{t("teacher.review.projects")}</h2>
            {extra.projects.length === 0 ? (
              <p className="t-muted">{t("teacher.student.noProjects")}</p>
            ) : (
              <ul className="t-rows">
                {extra.projects.map((project) => (
                  <li key={project.id} className="t-row">
                    <Link className="t-link" href={`/teacher/review${query}#project-${project.id}`}>
                      {project.title}
                    </Link>
                    <span className={project.score === null ? "t-pill t-pill-warn" : "t-pill t-pill-ok"}>
                      {project.score === null
                        ? t("teacher.grade.statusPending")
                        : t("teacher.grade.statusScored", { score: project.score })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
