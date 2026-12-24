import Link from "next/link";
import type { PathTask, TaskState } from "@/lib/home";
import { getT } from "@/lib/messages";
import { taskCode } from "@/lib/tasks";

const ICON: Record<TaskState, string> = { solved: "✓", scored: "✓", pending: "…", tried: "↻", open: "" };

type BlockListProps = {
  tasks: PathTask[];
  blocks: { block: number; total: number; solved: number }[];
  // блок, который раскрыт при открытии страницы
  openBlock: number | null;
};

// Задачи по блокам. Раскрыт один блок, остальные сворачиваются: 30 карточек подряд не читаются.
export default async function BlockList({ tasks, blocks, openBlock }: BlockListProps) {
  const t = await getT();
  return (
    <section className="blocks" aria-labelledby="blocks-title">
      <h2 id="blocks-title">{t("home.blocksTitle")}</h2>
      <p className="section-lead">{t("home.blocksLead")}</p>
      {blocks.map((block) => {
        const own = tasks.filter((task) => task.block === block.block);
        const done = block.solved === block.total;
        const skill = own[0]?.skill_code;
        return (
          <details key={block.block} className="block" open={block.block === openBlock}>
            <summary>
              <span className="block-name">
                {block.block}. {skill ? t(`skills.${skill}`) : ""}
              </span>
              <span className={done ? "block-count block-count-done" : "block-count"}>
                {done && <span aria-hidden="true">✓ </span>}
                {t("home.progressText", { solved: block.solved, total: block.total })}
              </span>
            </summary>
            <ol className="task-list">
              {own.map((task) => (
                <li key={task.id} className={`task-row task-row-${task.state}`}>
                  <span className="task-row-mark" aria-hidden="true">
                    {ICON[task.state]}
                  </span>
                  <span className="task-row-text">
                    <span className="task-row-head">
                      <Link className="task-link" href={`/tasks/${task.order_no}`} aria-describedby={`task-status-${task.order_no}`}>
                        {t("home.taskNumber", { number: taskCode(task) })}
                      </Link>
                      <span id={`task-status-${task.order_no}`} className="task-status">
                        {t(`home.status.${task.state}`)}
                      </span>
                    </span>
                    <span className="task-row-statement">{task.statement_kk}</span>
                    {task.level && <span className="task-row-level">{t(`level.${task.level}`)}</span>}
                  </span>
                </li>
              ))}
            </ol>
          </details>
        );
      })}
    </section>
  );
}
