import type { Metadata } from "next";
import ExportPanel from "@/components/teacher/ExportPanel";
import TestResultsTable from "@/components/teacher/TestResultsTable";
import TestSwitches from "@/components/teacher/TestSwitches";
import { getT } from "@/lib/messages";
import { listClasses, loadClassTests, type ClassInfo } from "@/lib/teacher";
import { loadClassPage, PageNotice } from "@/lib/teacher-page";
import { buildGroupRows, buildTestsView, type GroupRow } from "@/lib/teacher-view";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.tests.title") };
}

async function loadGroups(): Promise<GroupRow[] | null> {
  try {
    const classes = await listClasses();
    return buildGroupRows(await Promise.all(classes.map(async (cls: ClassInfo) => ({ cls, data: await loadClassTests(cls.id) }))));
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function TestsPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const page = await loadClassPage((await searchParams).class);
  if (page.kind !== "ok") return <PageNotice title="teacher.tests.title" kind={page.kind} />;

  const t = await getT();
  const { cls, data } = page;
  const view = buildTestsView(data, t);
  const groups = await loadGroups();

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <h1>{t("teacher.tests.title")}</h1>
        <p className="lead">
          {cls.label} · {t(`teacher.group.${cls.studyGroup}`)}
        </p>
      </header>

      <section className="t-panel" aria-labelledby="manage-title">
        <h2 id="manage-title">{t("teacher.tests.manage")}</h2>
        <p className="t-muted">{t("teacher.tests.manageHint")}</p>
        <TestSwitches classId={cls.id} tests={view.columns} />
      </section>

      <section className="t-heat">
        <TestResultsTable view={view} />
        <p className="t-muted">{t("teacher.tests.resultsNote")}</p>
      </section>

      {groups && (
        <section className="t-heat" aria-labelledby="groups-title">
          <h2 id="groups-title">{t("teacher.groups.title")}</h2>
          <div className="t-table-wrap" role="region" tabIndex={0} aria-labelledby="groups-title">
            <table className="t-table" data-table="groups">
              <thead>
                <tr>
                  <th scope="col">{t("teacher.classes.group")}</th>
                  <th scope="col">{t("teacher.card.active")}</th>
                  <th scope="col">{t("tests.pretest")}</th>
                  <th scope="col">{t("tests.posttest")}</th>
                  <th scope="col">{t("teacher.groups.gain")}</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((row) => (
                  <tr key={row.group} data-group={row.group}>
                    <th scope="row">{t(`teacher.group.${row.group}`)}</th>
                    <td className="t-num">{row.students}</td>
                    <td className="t-num">{row.pre}</td>
                    <td className="t-num">{row.post}</td>
                    <td className="t-num">{row.gain}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="t-muted">{t("teacher.groups.note")}</p>
        </section>
      )}

      <ExportPanel classCode={cls.code} classLabel={cls.label} studyGroup={cls.studyGroup} />
    </main>
  );
}
