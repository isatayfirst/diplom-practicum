import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AnswerPanel from "@/components/AnswerPanel";
import DataTable from "@/components/DataTable";
import LangSwitch from "@/components/LangSwitch";
import TaskChart from "@/components/TaskChart";
import { getTaskProgress, type TaskProgress } from "@/lib/answers";
import { MAX_TEXT_LENGTH } from "@/lib/check";
import { getLearnerState, type PathTask } from "@/lib/home";
import { getT } from "@/lib/messages";
import { readSession, SESSION_COOKIE } from "@/lib/session";
import { InactiveStudentError, SESSION_END_PATH } from "@/lib/students";
import { getDataset, getTask, isOrderNo, shuffleOptions, taskCode, type Dataset, type TaskDetail } from "@/lib/tasks";
import { getStudentClass } from "@/lib/tests";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ orderNo: string }>;
  searchParams: Promise<{ set?: string | string[]; retake?: string | string[] }>;
};

const TABLE_ID = "task-table";

function parseOrderNo(value: string): number | null {
  const orderNo = Number(value);
  return /^[1-9]\d*$/.test(value) && isOrderNo(orderNo) ? orderNo : null;
}

// Набор практики из адреса: «101-102-104», не больше трёх разных номеров, текущая задача внутри.
function parseSet(value: string | string[] | undefined, current: number): number[] {
  if (typeof value !== "string") return [];
  const numbers = value.split("-").map(parseOrderNo);
  if (numbers.some((item) => item === null)) return [];
  const unique = [...new Set(numbers as number[])];
  return unique.length <= 3 && unique.length === numbers.length && unique.includes(current) ? unique : [];
}

type Loaded = { task: TaskDetail; dataset: Dataset | null; progress: TaskProgress; path: PathTask[] };

async function loadTask(orderNo: number, studentId: string): Promise<Loaded | "missing" | "error"> {
  try {
    const { classId, studyGroup } = await getStudentClass(studentId);
    // Контрольному классу задачи недоступны: страница отвечает как для несуществующей задачи.
    if (studyGroup === "control") return "missing";
    const task = await getTask(orderNo);
    if (!task) return "missing";
    const [dataset, progress, learner] = await Promise.all([
      task.dataset_id ? getDataset(task.dataset_id) : null,
      getTaskProgress(studentId, task.id),
      getLearnerState(studentId, classId),
    ]);
    return { task, dataset, progress, path: learner.tasks };
  } catch (error) {
    if (error instanceof InactiveStudentError) redirect(SESSION_END_PATH);
    console.error(error);
    return "error";
  }
}

// Следующая нерешённая задача: сначала дальше по порядку, потом с начала.
function nextOpen(path: PathTask[], current: number): number | null {
  const open = path.filter((task) => task.order_no !== current && (task.state === "open" || task.state === "tried"));
  return (open.find((task) => task.order_no > current) ?? open[0])?.order_no ?? null;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const orderNo = parseOrderNo((await params).orderNo);
  const t = await getT();
  return orderNo ? { title: `${t("task.metaTitle")} · ${t("meta.title")}` } : {};
}

export default async function TaskPage({ params, searchParams }: PageProps) {
  const t = await getT();
  const orderNo = parseOrderNo((await params).orderNo);
  if (orderNo === null) notFound();

  const studentId = readSession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!studentId) redirect("/login");

  const query = await searchParams;
  const set = parseSet(query.set, orderNo);
  const retake = query.retake === "1";

  const loaded = await loadTask(orderNo, studentId);
  if (loaded === "missing") notFound();

  const top = (
    <div className="page-top">
      <Link className="back-link" href="/">
        <span aria-hidden="true">←</span> {t("task.back")}
      </Link>
      <LangSwitch />
    </div>
  );

  if (loaded === "error") {
    return (
      <main id="content" tabIndex={-1} className="page task-page">
        {top}
        <p className="notice notice-error" role="alert">
          {t("task.error")}
        </p>
      </main>
    );
  }

  const { task, dataset, progress, path } = loaded;
  const position = set.indexOf(orderNo);
  const following = set.length > 0 ? set[position + 1] : nextOpen(path, orderNo);
  const suffix = set.length > 0 ? `?set=${set.join("-")}${retake ? "&retake=1" : ""}` : "";
  const next = following
    ? { href: `/tasks/${following}${suffix}`, label: t("task.next") }
    : { href: set.length > 0 ? "/skills" : "/", label: t(set.length > 0 ? "task.finishPractice" : "task.toList") };

  return (
    <main id="content" tabIndex={-1} className="page task-page">
      {top}
      <div className="task-layout">
        <div className="task-content">
          <header className="task-card">
            <div className="task-meta">
              <h1 className="task-title">{t("home.taskNumber", { number: taskCode(task) })}</h1>
              {set.length > 0 && (
                <span className="task-status">{t("task.practice", { current: position + 1, total: set.length })}</span>
              )}
            </div>
            {task.skill_code && (
              <p className="task-skill-line">
                {t(`skills.${task.skill_code}`)}
                {task.level && ` · ${t(`level.${task.level}`)}`}
              </p>
            )}
            <p className="task-statement">{task.statement_kk}</p>
          </header>

          {dataset && task.chart && <TaskChart chart={task.chart} dataset={dataset} tableId={TABLE_ID} />}

          {dataset && (
            <DataTable
              id={TABLE_ID}
              caption={t("task.tableCaption", { label: dataset.label, name: dataset.name })}
              columns={dataset.data.columns}
              rows={dataset.data.rows}
              source={
                dataset.source_url
                  ? {
                      href: dataset.source_url,
                      host: new URL(dataset.source_url).hostname.replace(/^www\./, ""),
                      date: dataset.snapshot_date?.split("-").reverse().join(".") ?? null,
                    }
                  : null
              }
            />
          )}
        </div>

        {/* key: при переходе к следующей задаче поле и вердикт начинаются заново. */}
        <AnswerPanel
          key={`${orderNo}-${retake}`}
          orderNo={task.order_no}
          answerType={task.answer_type}
          options={task.options ? shuffleOptions(task.options, `${studentId}|${task.id}`) : []}
          skill={task.skill_code}
          textSent={progress.textSent}
          textMaxLength={MAX_TEXT_LENGTH}
          solved={progress.solved}
          startRetake={retake}
          explain={retake ? null : progress.explain}
          hasHint={task.has_hint}
          hint={progress.hint}
          next={next}
        />
      </div>
    </main>
  );
}
