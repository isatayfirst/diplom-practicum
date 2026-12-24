"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useT } from "@/components/LocaleProvider";
import { postJson } from "@/components/teacher/post";
import type { Level, SkillCode } from "@/lib/mastery";

export type SkillOption = { skill: SkillCode; levels: Level[] };
type Message = "saved" | "error" | null;

// Назначить тренировку: кому, навык, уровень. students не передан: назначение одному ученику с его карточки.
export default function AssignForm({
  classId,
  options,
  students,
  initial,
}: {
  classId: string;
  options: SkillOption[];
  students?: { id: string; number: number }[];
  initial: { studentId: string | null; skill?: SkillCode; level?: Level };
}) {
  const t = useT();
  const router = useRouter();
  const base = useId();
  const [target, setTarget] = useState(initial.studentId ?? "");
  const [skill, setSkill] = useState<SkillCode>(initial.skill ?? options[0].skill);
  const levels = options.find((option) => option.skill === skill)!.levels;
  const [level, setLevel] = useState<Level>(initial.level && levels.includes(initial.level) ? initial.level : levels[0]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function assign() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await postJson("/api/teacher/assignments", { classId, studentId: target || null, skill, level });
    setBusy(false);
    setMessage(result.ok ? "saved" : "error");
    if (result.ok) router.refresh();
  }

  return (
    <form
      className="t-form"
      onSubmit={(event) => {
        event.preventDefault();
        void assign();
      }}
    >
      {students && (
        <div className="t-field">
          <label htmlFor={`${base}-target`}>{t("teacher.assign.target")}</label>
          <select id={`${base}-target`} className="t-select" value={target} onChange={(event) => setTarget(event.target.value)}>
            <option value="">{t("teacher.assign.wholeClass")}</option>
            {students.map((student) => (
              <option key={student.id} value={student.id}>
                {t("common.studentNumber", { number: student.number })}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="t-field">
        <label htmlFor={`${base}-skill`}>{t("teacher.assign.skill")}</label>
        <select
          id={`${base}-skill`}
          className="t-select"
          value={skill}
          onChange={(event) => {
            const next = event.target.value as SkillCode;
            const available = options.find((option) => option.skill === next)!.levels;
            setSkill(next);
            if (!available.includes(level)) setLevel(available[0]);
          }}
        >
          {options.map((option) => (
            <option key={option.skill} value={option.skill}>
              {t(`skills.${option.skill}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="t-field">
        <label htmlFor={`${base}-level`}>{t("teacher.assign.level")}</label>
        <select id={`${base}-level`} className="t-select" value={level} onChange={(event) => setLevel(Number(event.target.value) as Level)}>
          {levels.map((value) => (
            <option key={value} value={value}>
              {t(`level.${value}`)}
            </option>
          ))}
        </select>
      </div>
      <button type="submit" className="t-button t-button-solid" aria-disabled={busy || undefined}>
        {t(busy ? "teacher.saving" : "teacher.assign.submit")}
      </button>
      <div className="t-live t-form-wide" role="status">
        {message && (
          <p className={message === "saved" ? "t-ok" : "notice notice-error"}>
            {t(message === "saved" ? "teacher.assign.saved" : "teacher.saveError")}
          </p>
        )}
      </div>
    </form>
  );
}
