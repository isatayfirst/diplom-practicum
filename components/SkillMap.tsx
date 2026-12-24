import { getT } from "@/lib/messages";
import type { SkillState } from "@/lib/mastery";
import type { ReactNode } from "react";

// Карта навыков: полоса на навык, ступени L1–L3. Уровни без задач не показываются.
// Состояние ступени видно по знаку и слову, а не только по цвету.
export default async function SkillMap({
  states,
  action,
}: {
  states: SkillState[];
  // ссылка «пройти ещё раз» и подобное: своё у ученика и у учителя
  action?: (state: SkillState, level: SkillState["levels"][number]) => ReactNode;
}) {
  const t = await getT();
  return (
    <ul className="skill-map">
      {states.map((state) => (
        <li key={state.skill} className="skill-row" data-skill={state.skill}>
          <div className="skill-head">
            <h3>{t(`skills.${state.skill}`)}</h3>
            <span className={state.masteredLevel ? "skill-status skill-status-done" : "skill-status"}>
              {state.masteredLevel
                ? t("skillStatus.mastered", { level: state.masteredLevel })
                : t(state.started ? "skillStatus.learning" : "skillStatus.none")}
            </span>
          </div>
          <ol className="skill-steps">
            {state.levels.map((level) => {
              const kind = level.mastered ? "done" : level.tried > 0 ? "learning" : "none";
              return (
                <li key={level.level} className={`skill-step skill-step-${kind}`} data-level={level.level} data-kind={kind}>
                  <span className="skill-step-name">
                    <span aria-hidden="true">{kind === "done" ? "✓ " : kind === "learning" ? "◐ " : "○ "}</span>
                    {t(`level.${level.level}`)}
                  </span>
                  <span className="skill-step-note">{t(`levelStatus.${kind}`)}</span>
                  <span className="skill-step-note">{t("skills.solvedOf", { solved: level.solved, total: level.total })}</span>
                  {action?.(state, level)}
                </li>
              );
            })}
          </ol>
        </li>
      ))}
    </ul>
  );
}
