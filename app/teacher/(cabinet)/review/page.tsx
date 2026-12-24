import type { Metadata } from "next";
import ProjectChart from "@/components/ProjectChart";
import ScoreForm from "@/components/teacher/ScoreForm";
import { getT } from "@/lib/messages";
import { listSubmittedProjects, type ProjectForReview } from "@/lib/projects";
import { getTaskStatements } from "@/lib/tasks";
import { buildOverview, loadAnswers, type GradeItem } from "@/lib/teacher";
import { loadClassPage, PageNotice } from "@/lib/teacher-page";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.review.title") };
}

type Work = { texts: (GradeItem & { statement: string })[]; projects: (ProjectForReview & { number: number })[] };

async function loadWork(grade: GradeItem[], numbers: Map<string, number>): Promise<Work | null> {
  try {
    const [answers, statements, projects] = await Promise.all([
      loadAnswers(grade.map((item) => item.attemptId)),
      getTaskStatements(),
      listSubmittedProjects([...numbers.keys()]),
    ]);
    // Порядок не зависит от оценки: после сохранения строка остаётся на месте, под рукой и под фокусом.
    return {
      texts: grade
        .map((item) => ({ ...item, answer: answers.get(item.attemptId) ?? "", statement: statements.get(item.taskCode) ?? "" }))
        .sort((a, b) => a.taskCode.localeCompare(b.taskCode, "en", { numeric: true }) || a.studentNumber - b.studentNumber),
      projects: projects
        .map((project) => ({ ...project, number: numbers.get(project.studentId)! }))
        .sort((a, b) => a.number - b.number || a.submittedAt.localeCompare(b.submittedAt)),
    };
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const page = await loadClassPage((await searchParams).class);
  if (page.kind !== "ok") return <PageNotice title="teacher.review.title" kind={page.kind} />;
  const { cls, data } = page;
  if (cls.studyGroup === "control") return <PageNotice title="teacher.review.title" kind="control" />;

  const numbers = new Map(data.students.filter((student) => student.status === "active").map((student) => [student.id, student.number]));
  const work = await loadWork(buildOverview(data).grade, numbers);
  if (!work) return <PageNotice title="teacher.review.title" kind="error" />;

  const t = await getT();
  const pill = (score: number | null) => (
    <span className={score === null ? "t-pill t-pill-warn" : "t-pill t-pill-ok"}>
      {score === null ? t("teacher.grade.statusPending") : t("teacher.grade.statusScored", { score })}
    </span>
  );

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <h1>{t("teacher.review.title")}</h1>
        <p className="lead">{t("teacher.review.lead", { label: cls.label })}</p>
      </header>

      <details className="rule">
        <summary>{t("teacher.review.rubric")}</summary>
        <ul>
          <li>{t("teacher.review.rubric2")}</li>
          <li>{t("teacher.review.rubric1")}</li>
          <li>{t("teacher.review.rubric0")}</li>
        </ul>
        <p>{t("teacher.review.rubricNote")}</p>
      </details>

      <section className="t-grade" aria-labelledby="grade-title">
        <h2 id="grade-title">{t("teacher.grade.title")}</h2>
        {work.texts.length === 0 ? (
          <p className="notice">{t("teacher.grade.empty")}</p>
        ) : (
          <ul className="t-grade-list">
            {work.texts.map((item) => (
              <li key={item.attemptId} className="t-grade-item" data-attempt-id={item.attemptId}>
                <div className="t-grade-head">
                  <h3>{t("teacher.grade.item", { student: item.studentNumber, task: item.taskCode })}</h3>
                  {pill(item.score)}
                </div>
                <p className="t-muted">{item.statement}</p>
                <blockquote className="t-grade-answer" aria-label={t("teacher.grade.answerLabel")}>
                  {item.answer}
                </blockquote>
                <ScoreForm name={`grade-${item.attemptId}`} url="/api/teacher/scores" body={{ attemptId: item.attemptId }} score={item.score} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="t-grade" aria-labelledby="projects-title">
        <h2 id="projects-title">{t("teacher.review.projects")}</h2>
        {work.projects.length === 0 ? (
          <p className="notice">{t("teacher.review.noProjects")}</p>
        ) : (
          <ul className="t-grade-list">
            {work.projects.map((project) => (
              // Новая версия работы — новая форма: старый выбор балла к ней не относится.
              <li key={`${project.id}-${project.submittedAt}`} id={`project-${project.id}`} className="t-grade-item">
                <div className="t-grade-head">
                  <h3>
                    {t("common.studentNumber", { number: project.number })} · {project.title}
                  </h3>
                  {pill(project.score)}
                </div>
                <p>
                  <strong>{t("data.question")}:</strong> {project.question}
                </p>
                <ProjectChart t={t} title={project.title} unit={project.unit} rows={project.rows} />
                <blockquote className="t-grade-answer" aria-label={t("data.conclusion")}>
                  {project.conclusion}
                </blockquote>
                <ScoreForm
                  name={`project-${project.id}`}
                  url="/api/teacher/project-scores"
                  body={{ id: project.id, submittedAt: project.submittedAt }}
                  score={project.score}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
