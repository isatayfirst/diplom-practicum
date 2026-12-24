import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import BlockList from "@/components/BlockList";
import NextStepCard from "@/components/NextStepCard";
import ProgressBar from "@/components/ProgressBar";
import RefreshOnReturn from "@/components/RefreshOnReturn";
import SessionNote from "@/components/SessionNote";
import StudentTop from "@/components/StudentTop";
import TestList from "@/components/TestList";
import { getHomeState, type HomeState } from "@/lib/home";
import { getT } from "@/lib/messages";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { InactiveStudentError, SESSION_END_PATH } from "@/lib/students";

export const dynamic = "force-dynamic";

async function loadHomeState(studentId: string): Promise<HomeState | null> {
  try {
    return await getHomeState(studentId);
  } catch (error) {
    if (error instanceof InactiveStudentError) redirect(SESSION_END_PATH);
    console.error(error);
    return null;
  }
}

export default async function HomePage() {
  const studentId = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!studentId) redirect("/login");

  const t = await getT();
  const state = await loadHomeState(studentId);

  if (!state) {
    return (
      <main id="content" tabIndex={-1} className="page">
        <StudentTop current="home" />
        <header className="page-header">
          <h1>{t("home.title")}</h1>
        </header>
        <p className="notice notice-error" role="alert">
          {t("home.error")}
        </p>
      </main>
    );
  }

  if (state.variant === "control") {
    return (
      <main id="content" tabIndex={-1} className="page">
        <RefreshOnReturn />
        <StudentTop sections={false} />
        <header className="page-header">
          <h1>{t("home.welcome")}</h1>
          <p className="lead">{t("home.controlLead")}</p>
        </header>
        {state.tests.length > 0 ? <TestList tests={state.tests} /> : <p className="notice">{t("tests.empty")}</p>}
        <SessionNote />
      </main>
    );
  }

  const { tasks, next, solvedCount, started, blocks, streak, tests } = state;
  // Открытый тест важнее практики: он стоит выше. Закрытые и завершённые — внизу.
  const openTests = tests.filter((test) => test.status === "open");
  const otherTests = tests.filter((test) => test.status !== "open");
  const nextBlock = tasks.find((task) => task.order_no === next?.orderNos[0])?.block;

  return (
    <main id="content" tabIndex={-1} className="page">
      <RefreshOnReturn />
      <StudentTop current="home" />
      <header className="page-header">
        <h1>{t(started ? "home.returningTitle" : "home.welcome")}</h1>
        <p className="lead">{t(started ? "home.returningLead" : "home.firstLead")}</p>
      </header>

      {openTests.length > 0 && <TestList tests={openTests} />}

      {next ? (
        <NextStepCard next={next} first={!started} />
      ) : (
        <p className="notice">
          {t(tasks.length > 0 ? "home.allDone" : "home.empty")}
          {tasks.length > 0 && (
            <>
              {" "}
              <Link href="/skills">{t("home.toSkills")}</Link>
            </>
          )}
        </p>
      )}

      {started && (
        <section className="home-progress" aria-label={t("home.progressLabel")}>
          <ProgressBar solved={solvedCount} total={tasks.length} />
          {streak.current > 0 && <p className="streak-line">{t("home.streak", { count: streak.current })}</p>}
        </section>
      )}

      {tasks.length > 0 && <BlockList tasks={tasks} blocks={blocks} openBlock={nextBlock ?? blocks[0]?.block ?? null} />}

      {otherTests.length > 0 && <TestList tests={otherTests} />}
      <SessionNote />
    </main>
  );
}
