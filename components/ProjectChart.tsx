import Chart from "@/components/Chart";
import type { ProjectRow } from "@/lib/project-rules";
import type { TFn } from "@/lib/t";

const show = (value: number) => String(value).replace(".", ",");
const short = (label: string) => (label.length > 6 ? `${label.slice(0, 5)}…` : label);

// Диаграмма своих данных: у ученика в редакторе и у учителя при проверке одна и та же.
export default function ProjectChart({ t, title, unit, rows }: { t: TFn; title: string; unit: string; rows: ProjectRow[] }) {
  if (rows.length === 0) return null;
  return (
    <figure className="chart">
      <figcaption>{title || t("data.chartTitle")}</figcaption>
      <div className="chart-scroll" role="region" tabIndex={0} aria-label={t("data.chartRegion")}>
        <Chart
          type="bar"
          points={rows.map((row) => ({ label: row.label, short: short(row.label), text: show(row.value), value: row.value }))}
          xName=""
          yName={unit}
          ariaLabel={t("data.chartAria", { values: rows.map((row) => `${row.label} — ${show(row.value)}`).join("; ") })}
        />
      </div>
    </figure>
  );
}
