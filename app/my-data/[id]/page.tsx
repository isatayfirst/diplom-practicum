import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LangSwitch from "@/components/LangSwitch";
import ProjectEditor from "@/components/ProjectEditor";
import { requireLearner } from "@/lib/learner-page";
import { getT } from "@/lib/messages";
import { getProject, type Project } from "@/lib/projects";
import { UUID } from "@/lib/uuid";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("data.title") };
}

type Loaded = { kind: "new" } | { kind: "missing" } | { kind: "error" } | { kind: "ok"; project: Project };

async function load(id: string): Promise<Loaded> {
  const learner = await requireLearner();
  if (!learner) return { kind: "error" };
  if (id === "new") return { kind: "new" };
  if (!UUID.test(id)) return { kind: "missing" };
  try {
    const project = await getProject(learner.studentId, id);
    return project ? { kind: "ok", project } : { kind: "missing" };
  } catch (error) {
    console.error(error);
    return { kind: "error" };
  }
}

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const loaded = await load((await params).id);
  if (loaded.kind === "missing") notFound();
  const t = await getT();

  return (
    <main id="content" tabIndex={-1} className="page">
      <div className="page-top">
        <Link className="back-link" href="/my-data">
          <span aria-hidden="true">←</span> {t("data.back")}
        </Link>
        <LangSwitch />
      </div>
      <header className="page-header">
        <h1>{loaded.kind === "ok" ? loaded.project.title : t("data.newTitle")}</h1>
        <p className="lead">{t("data.privacy")}</p>
      </header>
      {loaded.kind === "error" ? (
        <p className="notice notice-error" role="alert">
          {t("data.loadError")}
        </p>
      ) : (
        <ProjectEditor project={loaded.kind === "ok" ? loaded.project : null} />
      )}
    </main>
  );
}
