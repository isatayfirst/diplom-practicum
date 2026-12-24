import Link from "next/link";
import { practiceHref, type NextStep } from "@/lib/home";
import { getT } from "@/lib/messages";

// Одна рекомендация «что дальше»: назначение учителя важнее автоматической.
export default async function NextStepCard({ next, first }: { next: NextStep; first: boolean }) {
  const t = await getT();
  // Назначение считает и повторное решение: решённая раньше задача сразу открывается заново.
  const teacher = next.source === "teacher";
  return (
    <section className="next-card" aria-labelledby="next-title">
      <p className="next-eyebrow">{t(teacher ? "next.teacher" : first ? "next.start" : "next.auto")}</p>
      <h2 id="next-title" className="next-title">
        {t(`skills.${next.skill}`)}
      </h2>
      <p>
        {t(`level.${next.level}`)}
        {teacher
          ? ` · ${t("next.assigned", { done: next.done, need: next.need })}`
          : ` · ${t("next.count", { count: next.orderNos.length })}`}
      </p>
      <Link className="next-link" href={`${practiceHref(next.orderNos)}${teacher ? "&retake=1" : ""}`}>
        {t(first ? "next.buttonStart" : "next.button")}
      </Link>
    </section>
  );
}
