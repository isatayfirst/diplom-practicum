import Chart from "@/components/Chart";
import { getT } from "@/lib/messages";
import type { ChartConfig, Dataset } from "@/lib/tasks";

type TaskChartProps = { chart: ChartConfig; dataset: Dataset; tableId: string };

function parseValue(text: string): number | null {
  const value = Number(text.replace(",", "."));
  return text.trim() !== "" && Number.isFinite(value) ? value : null;
}

// Год есть в названии таблицы, поэтому под столбцом у даты только день и месяц.
function shortLabel(label: string): string {
  if (/^\d{2}\.\d{2}\.\d{4}$/.test(label)) return label.slice(0, 5);
  return label.length > 7 ? `${label.slice(0, 6)}…` : label;
}

// Какие колонки показать, задано у самой задачи в базе (tasks.chart).
export default async function TaskChart({ chart, dataset, tableId }: TaskChartProps) {
  const t = await getT();
  const { columns, rows } = dataset.data;
  const labelName = columns[chart.label];
  const valueName = columns[chart.value];
  if (!labelName || !valueName) return null;

  const points = rows.flatMap((row) => {
    const value = parseValue(row[chart.value]);
    return value === null ? [] : [{ label: row[chart.label], short: shortLabel(row[chart.label]), text: row[chart.value], value }];
  });
  const skipped = rows.filter((row) => parseValue(row[chart.value]) === null);
  if (points.length === 0) return null;

  return (
    <>
      <figure className="chart">
        <figcaption id="chart-caption">{t("chart.caption", { label: dataset.label, name: dataset.name })}</figcaption>
        {/* Подписи не должны сжиматься меньше 13 px: широкая диаграмма прокручивается внутри своей области. */}
        <div className="chart-scroll" role="region" tabIndex={0} aria-labelledby="chart-caption">
          <Chart
            type={chart.type}
            points={points}
            xName={labelName}
            yName={valueName}
            ariaLabel={t(chart.type === "line" ? "chart.ariaLine" : "chart.ariaLabel", {
              x: labelName,
              y: valueName,
              values: points.map((point) => `${point.label} — ${point.text}`).join("; "),
            })}
          />
        </div>
        {skipped.length > 0 && (
          <p className="chart-note">
            {t("chart.skipped", { rows: skipped.map((row) => `${row[chart.label]} (${row[chart.value]})`).join("; ") })}
          </p>
        )}
      </figure>
      <a className="chart-table-link" href={`#${tableId}`}>
        {t("chart.tableLink")}
      </a>
    </>
  );
}
