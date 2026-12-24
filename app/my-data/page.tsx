import type { Metadata } from "next";
import Link from "next/link";
import RefreshOnReturn from "@/components/RefreshOnReturn";
import StudentTop from "@/components/StudentTop";
import { requireLearner } from "@/lib/learner-page";
import { getT } from "@/lib/messages";
import { MAX_PROJECTS } from "@/lib/project-rules";
import { listProjects, type Project } from "@/lib/projects";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("data.title") };
}

async function load(): Promise<Project[] | null> {
  const learner = await requireLearner();
  if (!learner) return null;
  try {
    return await listProjects(learner.studentId);
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function MyDataPage() {
  const projects = await load();
  const t = await getT();

  return (
    <main id="content" tabIndex={-1} className="page">
      <RefreshOnReturn />
      <StudentTop current="data" />
      <header className="page-header">
        <h1>{t("data.title")}</h1>
        <p className="lead">{t("data.lead")}</p>
      </header>

      {!projects ? (
        <p className="notice notice-error" role="alert">
          {t("data.loadError")}
        </p>
      ) : (
        <>
          <ol className="data-steps">
            <li>{t("data.step1")}</li>
            <li>{t("data.step2")}</li>
            <li>{t("data.step3")}</li>
          </ol>

          {projects.length > 0 && (
            <section aria-labelledby="my-works">
              <h2 id="my-works">{t("data.works")}</h2>
              <ul className="work-list">
                {projects.map((project) => (
                  <li key={project.id} className="task-card">
                    <div className="task-meta">
                      <h3>
                        <Link className="task-link" href={`/my-data/${project.id}`}>
                          {project.title}
                        </Link>
                      </h3>
                      <span className={project.status === "draft" ? "task-status" : "task-status task-status-ok"}>
                        {t(`data.status.${project.status}`)}
                      </span>
                    </div>
                    <p className="task-skill-line">
                      {t(`data.topic.${project.topic}`)} · {t("data.rowCount", { count: project.rows.length })}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {projects.length < MAX_PROJECTS ? (
            <Link className="next-link" href="/my-data/new">
              {t(projects.length > 0 ? "data.newMore" : "data.new")}
            </Link>
          ) : (
            <p className="notice">{t("data.limit", { max: MAX_PROJECTS })}</p>
          )}
        </>
      )}
    </main>
  );
}
