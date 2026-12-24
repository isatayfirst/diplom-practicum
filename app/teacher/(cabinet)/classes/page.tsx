import type { Metadata } from "next";
import Link from "next/link";
import ClassArchive from "@/components/teacher/ClassArchive";
import ClassForm from "@/components/teacher/ClassForm";
import { getT } from "@/lib/messages";
import { listAllClasses, MAX_CLASS_SIZE, MAX_LABEL_LENGTH, requireTeacherPage } from "@/lib/teacher";
import { PageNotice } from "@/lib/teacher-page";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.classes.title") };
}

type Classes = Awaited<ReturnType<typeof listAllClasses>>;

async function load(): Promise<Classes | null> {
  try {
    return await listAllClasses();
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function ClassesPage() {
  await requireTeacherPage();
  const classes = await load();
  if (!classes) return <PageNotice title="teacher.classes.title" kind="error" />;

  const t = await getT();
  const active = classes.filter((item) => item.active);
  const archived = classes.filter((item) => !item.active);

  const list = (items: Classes) => (
    <ul className="t-rows">
      {items.map((item) => (
        <li key={item.id} className="t-row" data-class={item.code}>
          <div className="t-switch-text">
            {item.active ? (
              <Link className="t-link" href={`/teacher/students?class=${encodeURIComponent(item.code)}`}>
                {item.label}
              </Link>
            ) : (
              <strong>{item.label}</strong>
            )}
            <p className="t-muted">
              <span className="t-code">{item.code}</span> · {t(`teacher.group.${item.studyGroup}`)} ·{" "}
              {t("teacher.classes.students", { count: item.studentCount })}
            </p>
          </div>
          <ClassArchive classId={item.id} label={item.label} active={item.active} />
        </li>
      ))}
    </ul>
  );

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <h1>{t("teacher.classes.title")}</h1>
        <p className="lead">{t("teacher.classes.lead")}</p>
      </header>

      <section className="t-panel" aria-labelledby="new-class">
        <h2 id="new-class">{t("teacher.classes.new")}</h2>
        <ClassForm maxStudents={MAX_CLASS_SIZE} maxLabel={MAX_LABEL_LENGTH} />
      </section>

      <section className="t-panel" aria-labelledby="active-classes">
        <h2 id="active-classes">{t("teacher.classes.active")}</h2>
        {active.length === 0 ? <p className="t-muted">{t("teacher.noClasses")}</p> : list(active)}
      </section>

      {archived.length > 0 && (
        <details className="t-panel rule">
          <summary>{t("teacher.classes.archived", { count: archived.length })}</summary>
          {list(archived)}
        </details>
      )}
    </main>
  );
}
