import Link from "next/link";
import { getT } from "@/lib/messages";
import type { TFn } from "@/lib/t";
import type { Cell, Overview } from "@/lib/teacher";

function shortText(t: TFn, cell: Cell): string {
  switch (cell.state) {
    case "none":
      return t("teacher.cell.shortNone");
    case "unsolved":
      return t("teacher.cell.shortUnsolved", { count: cell.attempts });
    case "solved":
      return t("teacher.cell.shortSolved", { count: cell.attempts });
    case "pending":
      return t("teacher.cell.shortPending", { count: cell.attempts });
    case "scored":
      return t("teacher.cell.shortScored", { score: cell.score ?? 0 });
  }
}

function wordText(t: TFn, cell: Cell): string {
  switch (cell.state) {
    case "none":
      return t("teacher.cell.none");
    case "unsolved":
      return t("teacher.cell.unsolved", { count: cell.attempts });
    case "solved":
      return t("teacher.cell.solved", { count: cell.attempts });
    case "pending":
      return t("teacher.cell.pending", { count: cell.attempts });
    case "scored":
      return t("teacher.cell.scored", { score: cell.score ?? 0, count: cell.attempts });
  }
}

// Карта: цветная таблица для глаз и та же таблица словами для чтения с экрана.
// Цвет не единственный признак: в цветной ячейке есть знак, в текстовой версии слова.
export default async function HeatMap({ overview, classCode }: { overview: Overview; classCode: string }) {
  const t = await getT();
  const total = overview.tasks.length;
  // Блоки отделены линией: в 30 столбцах иначе не найти нужный.
  const edge = (index: number) => index > 0 && overview.tasks[index].block !== overview.tasks[index - 1].block;
  return (
    <section className="t-heat" aria-labelledby="heat-title">
      <h2 id="heat-title">{t("teacher.heat.caption")}</h2>

      {/* Область прокрутки доступна с клавиатуры; сама цветная таблица скрыта: то же самое даёт текстовая версия ниже. */}
      <div className="t-table-wrap" role="region" tabIndex={0} aria-label={t("teacher.heat.visualLabel")}>
        <table className="t-table t-heat-table" data-table="heat-visual" aria-hidden="true">
          <thead>
            <tr>
              <th scope="col">{t("teacher.heat.student")}</th>
              {overview.tasks.map((task, index) => (
                <th scope="col" key={task.id} className={edge(index) ? "t-block-edge" : undefined}>
                  {task.code}
                </th>
              ))}
              <th scope="col">{t("teacher.heat.done")}</th>
            </tr>
          </thead>
          <tbody>
            {overview.rows.map((row) => (
              <tr key={row.number}>
                <th scope="row">{t("common.studentNumber", { number: row.number })}</th>
                {row.cells.map((cell, index) => (
                  <td key={overview.tasks[index].id} className={`t-cell t-cell-${cell.state}${edge(index) ? " t-block-edge" : ""}`}>
                    {shortText(t, cell)}
                  </td>
                ))}
                <td className="t-num">{t("teacher.ratio", { value: row.done, total })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="t-legend" aria-hidden="true">
        {(["none", "unsolved", "solved", "pending", "scored"] as const).map((state) => (
          <li key={state}>
            <span className={`t-legend-swatch t-cell-${state}`} />
            {t(`teacher.legend.${state}`)}
          </li>
        ))}
      </ul>

      <details className="t-text-version">
        <summary>{t("teacher.heat.textVersion")}</summary>
        <div className="t-table-wrap" role="region" tabIndex={0} aria-label={t("teacher.heat.textCaption")}>
          <table className="t-table" data-table="heat-text">
            <caption>{t("teacher.heat.textCaption")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("teacher.heat.student")}</th>
                {overview.tasks.map((task) => (
                  <th scope="col" key={task.id}>
                    {t("home.taskNumber", { number: task.code })}
                  </th>
                ))}
                <th scope="col">{t("teacher.heat.done")}</th>
              </tr>
            </thead>
            <tbody>
              {overview.rows.map((row) => (
                <tr key={row.number} data-student-number={row.number}>
                  <th scope="row">
                    <Link className="t-link" href={`/teacher/students/${row.number}?class=${encodeURIComponent(classCode)}`}>
                      {t("common.studentNumber", { number: row.number })}
                    </Link>
                  </th>
                  {row.cells.map((cell, index) => (
                    <td
                      key={overview.tasks[index].id}
                      data-state={cell.state}
                      data-attempts={cell.attempts}
                      data-score={cell.score ?? ""}
                    >
                      {wordText(t, cell)}
                    </td>
                  ))}
                  <td data-done={row.done}>{t("teacher.ratio", { value: row.done, total })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
