import { getT } from "@/lib/messages";
import type { SkillReportRow } from "@/lib/teacher-skills";
import { DASH, formatPercent } from "@/lib/teacher-view";

const LEVELS = [1, 2, 3] as const;

function shade(percent: number): string {
  return percent >= 70 ? "t-share-high" : percent >= 40 ? "t-share-mid" : "t-share-low";
}

// Класс × навык: какая доля учеников освоила каждый уровень. Число написано словами-цифрами, цвет только помогает.
export default async function SkillTable({ rows, students }: { rows: SkillReportRow[]; students: number }) {
  const t = await getT();
  return (
    <section className="t-heat" aria-labelledby="skills-title">
      <h2 id="skills-title">{t("teacher.skills.title")}</h2>
      <p className="t-muted">{t("teacher.skills.lead")}</p>
      <div className="t-table-wrap" role="region" tabIndex={0} aria-labelledby="skills-title">
        <table className="t-table" data-table="skills">
          <thead>
            <tr>
              <th scope="col">{t("teacher.assign.skill")}</th>
              {LEVELS.map((level) => (
                <th scope="col" key={level}>
                  {t(`level.${level}`)}
                </th>
              ))}
              <th scope="col">{t("teacher.skills.firstTry")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.skill} data-skill={row.skill}>
                <th scope="row">{t(`skills.${row.skill}`)}</th>
                {LEVELS.map((level) => {
                  const cell = row.levels.find((item) => item.level === level);
                  return cell ? (
                    <td key={level} className={`t-num ${shade(cell.percent)}`} data-mastered={cell.mastered}>
                      {t("teacher.skills.cell", { percent: cell.percent, count: cell.mastered, total: students })}
                    </td>
                  ) : (
                    <td key={level} className="t-muted">
                      <span aria-hidden="true">{DASH}</span>
                      <span className="visually-hidden">{t("teacher.skills.noTasks")}</span>
                    </td>
                  );
                })}
                <td className="t-num">{formatPercent(row.firstTry)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
