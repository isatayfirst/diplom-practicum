import type { Metadata } from "next";
import Link from "next/link";
import HeatMap from "@/components/teacher/HeatMap";
import SkillTable from "@/components/teacher/SkillTable";
import TestResultsTable from "@/components/teacher/TestResultsTable";
import { getT } from "@/lib/messages";
import { listSubmittedProjects } from "@/lib/projects";
import type { MessageKey } from "@/lib/t";
import { buildOverview } from "@/lib/teacher";
import { Card, loadClassPage, PageNotice } from "@/lib/teacher-page";
import { buildSkillReport } from "@/lib/teacher-skills";
import { assignHref, buildTestsView, DASH, formatNumber, formatPercent, formatRatio } from "@/lib/teacher-view";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("teacher.overview.title") };
}

async function countUnscoredProjects(studentIds: string[]): Promise<number> {
  try {
    return (await listSubmittedProjects(studentIds)).filter((project) => project.score === null).length;
  } catch (error) {
    // Счётчик второстепенный: из-за него страница не закрывается.
    console.error(error);
    return 0;
  }
}

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const page = await loadClassPage((await searchParams).class);
  if (page.kind !== "ok") return <PageNotice title="teacher.overview.title" kind={page.kind} />;

  const t = await getT();
  const { cls, data } = page;
  const control = cls.studyGroup === "control";
  const tests = buildTestsView(data, t);
  const post = tests.columns.find((column) => column.kind === "posttest");
  const { overview, grade } = buildOverview(data);
  const report = buildSkillReport(data);
  const activeIds = data.students.filter((student) => student.status === "active").map((student) => student.id);
  const waiting = control ? 0 : grade.filter((item) => item.score === null).length + (await countUnscoredProjects(activeIds));
  const query = `?class=${encodeURIComponent(cls.code)}`;
  const error = (code: string) => t(`error.${code}.name` as MessageKey);

  return (
    <main id="content" tabIndex={-1} className="t-main">
      <header>
        <h1>{t("teacher.overview.title")}</h1>
        <p className="lead">
          {t(control ? "teacher.overview.subtitleControl" : "teacher.overview.subtitleExperimental", { label: cls.label })}
        </p>
      </header>

      <div className="t-cards">
        <Card label={t("teacher.card.active")} value={String(activeIds.length)} />
        {control ? (
          <>
            <Card label={t("teacher.card.pretestAvg")} value={tests.pretestAverage} />
            <Card label={t("teacher.card.posttest")} value={post?.open ? t("teacher.tests.open") : t("teacher.tests.closed")} />
          </>
        ) : (
          <>
            <Card label={t("teacher.card.avgDone")} value={formatRatio(t, overview.avgDone, overview.tasks.length)} />
            <Card label={t("teacher.card.avgAttempts")} value={overview.avgAttempts === null ? DASH : formatNumber(overview.avgAttempts)} />
            <Card label={t("teacher.card.waiting")} value={String(waiting)}>
              {waiting > 0 && (
                <Link className="t-link" href={`/teacher/review${query}`}>
                  {t("teacher.card.toReview")}
                </Link>
              )}
            </Card>
          </>
        )}
      </div>

      {activeIds.length === 0 ? (
        <p className="notice">{t("teacher.empty.students")}</p>
      ) : control ? (
        <TestResultsTable view={tests} />
      ) : (
        <>
          <section className="t-panel" aria-labelledby="weak-title">
            <h2 id="weak-title">{t("teacher.weak.title")}</h2>
            {report.weakest.length === 0 ? (
              <p className="t-muted">{t("teacher.weak.empty")}</p>
            ) : (
              <ul className="t-rows">
                {report.weakest.map((row) => (
                  <li key={row.skill} className="t-row">
                    <div className="t-switch-text">
                      <strong>{t(`skills.${row.skill}`)}</strong>
                      <p className="t-muted">
                        {t("teacher.weak.firstTry", { percent: formatPercent(row.firstTry) })}
                        {row.topError && ` · ${t("teacher.weak.error", { error: error(row.topError) })}`}
                      </p>
                    </div>
                    <Link className="t-button t-button-outline" href={assignHref(cls.code, row.skill, row.suggested)}>
                      {t("teacher.assign.short", { level: row.suggested })}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="t-panel" aria-labelledby="help-title">
            <h2 id="help-title">{t("teacher.help.title")}</h2>
            <p className="t-muted">{t("teacher.help.lead")}</p>
            {report.help.length === 0 ? (
              <p>{t("teacher.help.empty")}</p>
            ) : (
              <ul className="t-rows">
                {report.help.map((item) => (
                  <li key={`${item.number}-${item.skill}`} className="t-row">
                    <div className="t-switch-text">
                      <Link className="t-link" href={`/teacher/students/${item.number}${query}`}>
                        {t("teacher.students.one", { number: item.number })}
                      </Link>
                      <p className="t-muted">
                        {t(`skills.${item.skill}`)} · {t("teacher.help.run", { count: item.run })}
                        {item.topError && ` · ${error(item.topError)}`}
                      </p>
                    </div>
                    <Link className="t-button t-button-outline" href={assignHref(cls.code, item.skill, item.level, item.number)}>
                      {t("teacher.assign.short", { level: item.level })}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <SkillTable rows={report.rows} students={report.students} />
          <HeatMap overview={overview} classCode={cls.code} />
        </>
      )}

      {overview.excludedCount > 0 && <p className="t-muted">{t("teacher.excludedNote", { count: overview.excludedCount })}</p>}
    </main>
  );
}
