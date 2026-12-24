import type { Metadata } from "next";
import Link from "next/link";
import NextStepCard from "@/components/NextStepCard";
import RefreshOnReturn from "@/components/RefreshOnReturn";
import SkillMap from "@/components/SkillMap";
import StudentTop from "@/components/StudentTop";
import { getLearnerState, practiceHref, type LearnerState } from "@/lib/home";
import { requireLearner } from "@/lib/learner-page";
import { practiceSet } from "@/lib/mastery";
import { getT } from "@/lib/messages";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT())("skills.title") };
}

async function load(): Promise<LearnerState | null> {
  const learner = await requireLearner();
  if (!learner) return null;
  try {
    return await getLearnerState(learner.studentId, learner.classId);
  } catch (error) {
    console.error(error);
    return null;
  }
}

export default async function SkillsPage() {
  const state = await load();
  const t = await getT();

  return (
    <main id="content" tabIndex={-1} className="page">
      <RefreshOnReturn />
      <StudentTop current="skills" />
      <header className="page-header">
        <h1>{t("skills.title")}</h1>
        <p className="lead">{t("skills.lead")}</p>
      </header>

      {!state && (
        <p className="notice notice-error" role="alert">
          {t("home.error")}
        </p>
      )}

      {state && (
        <>
          {state.next && <NextStepCard next={state.next} first={!state.started} />}

          <section aria-labelledby="map-title">
            <h2 id="map-title">{t("skills.mapTitle")}</h2>
            <SkillMap
              states={state.states}
              action={(skill, level) => {
                const solved = new Set(state.tasks.filter((task) => task.state === "solved" || task.state === "scored").map((task) => task.id));
                const tried = new Set(state.tasks.filter((task) => task.state !== "open").map((task) => task.id));
                const set = practiceSet(state.tasks, { skill: skill.skill, level: level.level }, tried, solved);
                // Всё решено: остаётся перепрохождение. Иначе обычная практика.
                const again = level.solved === level.total;
                return (
                  <Link className="skill-step-link" href={`${practiceHref(set.map((task) => task.order_no))}${again ? "&retake=1" : ""}`}>
                    {t(again ? "skills.retake" : "skills.practice")}
                    <span className="visually-hidden">
                      : {t(`skills.${skill.skill}`)}, {t(`level.${level.level}`)}
                    </span>
                  </Link>
                );
              }}
            />
            <details className="rule">
              <summary>{t("skills.ruleTitle")}</summary>
              <p>{t("skills.ruleMain")}</p>
              <p>{t("skills.ruleRetake")}</p>
            </details>
          </section>

          <section aria-labelledby="badges-title" className="badges-section">
            <h2 id="badges-title">{t("badges.title")}</h2>
            <ul className="badges">
              <li className={state.streak.badge ? "badge badge-earned" : "badge"} data-earned={state.streak.badge}>
                <span className="badge-icon" aria-hidden="true">
                  3✓
                </span>
                <span>
                  <strong>{t("badges.streak")}</strong>
                  <span className="badge-note">
                    {state.streak.badge ? t("badges.streakBest", { count: state.streak.best }) : t("badges.streakHow")}
                  </span>
                </span>
              </li>
              {state.blocks.map((block) => {
                const earned = block.solved === block.total;
                const skill = state.tasks.find((task) => task.block === block.block)?.skill_code;
                return (
                  <li key={block.block} className={earned ? "badge badge-earned" : "badge"} data-earned={earned}>
                    <span className="badge-icon" aria-hidden="true">
                      {block.block}
                    </span>
                    <span>
                      <strong>{skill ? t(`skills.${skill}`) : block.block}</strong>
                      <span className="badge-note">
                        {earned ? t("badges.earned") : t("badges.blockHow", { left: block.total - block.solved })}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </main>
  );
}
