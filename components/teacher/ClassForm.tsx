"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useT } from "@/components/LocaleProvider";
import { postJson } from "@/components/teacher/post";

const CODE = /^[A-Z0-9][A-Z0-9-]{1,15}$/;
type Problem = "label" | "code" | "count" | "taken" | "error" | null;

// Новый класс: название, код для входа, группа и сколько номеров выдать. После создания сразу список кодов.
export default function ClassForm({ maxStudents, maxLabel }: { maxStudents: number; maxLabel: number }) {
  const t = useT();
  const router = useRouter();
  const base = useId();
  const [label, setLabel] = useState("");
  const [code, setCode] = useState("");
  const [group, setGroup] = useState<"experimental" | "control">("experimental");
  const [count, setCount] = useState("25");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem>(null);

  async function create() {
    if (busy) return;
    const number = Number(count);
    const found: Problem = !label.trim()
      ? "label"
      : !CODE.test(code)
        ? "code"
        : !/^\d+$/.test(count) || number > maxStudents
          ? "count"
          : null;
    setProblem(found);
    if (found) {
      document.getElementById(`${base}-${found}`)?.focus();
      return;
    }
    setBusy(true);
    const result = await postJson("/api/teacher/classes", { code, label: label.trim(), studyGroup: group, count: number });
    if (result.ok) {
      router.push(`/teacher/students?class=${encodeURIComponent(code)}`);
      router.refresh();
      return;
    }
    setBusy(false);
    setProblem(result.status === 409 ? "taken" : "error");
  }

  return (
    <form
      className="t-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void create();
      }}
    >
      <div className="t-field">
        <label htmlFor={`${base}-label`}>{t("teacher.classes.label")}</label>
        <input
          id={`${base}-label`}
          className="t-select"
          maxLength={maxLabel}
          value={label}
          placeholder={t("teacher.classes.labelExample")}
          aria-invalid={problem === "label"}
          onChange={(event) => setLabel(event.target.value)}
        />
      </div>
      <div className="t-field">
        <label htmlFor={`${base}-code`}>{t("teacher.classes.code")}</label>
        <input
          id={`${base}-code`}
          className="t-select"
          maxLength={16}
          autoCapitalize="characters"
          autoComplete="off"
          value={code}
          placeholder="8A-2027"
          aria-invalid={problem === "code" || problem === "taken"}
          aria-describedby={`${base}-code-hint`}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
        />
        <p id={`${base}-code-hint`} className="t-field-hint">
          {t("teacher.classes.codeHint")}
        </p>
      </div>
      <div className="t-field">
        <label htmlFor={`${base}-group`}>{t("teacher.classes.group")}</label>
        <select
          id={`${base}-group`}
          className="t-select"
          value={group}
          aria-describedby={`${base}-group-hint`}
          onChange={(event) => setGroup(event.target.value as typeof group)}
        >
          <option value="experimental">{t("teacher.group.experimental")}</option>
          <option value="control">{t("teacher.group.control")}</option>
        </select>
        <p id={`${base}-group-hint`} className="t-field-hint">
          {t(`teacher.classes.groupHint.${group}`)}
        </p>
      </div>
      <div className="t-field">
        <label htmlFor={`${base}-count`}>{t("teacher.classes.count")}</label>
        <input
          id={`${base}-count`}
          className="t-select"
          inputMode="numeric"
          autoComplete="off"
          value={count}
          aria-invalid={problem === "count"}
          aria-describedby={`${base}-count-hint`}
          onChange={(event) => setCount(event.target.value)}
        />
        <p id={`${base}-count-hint`} className="t-field-hint">
          {t("teacher.classes.countHint", { max: maxStudents })}
        </p>
      </div>
      <button type="submit" className="t-button t-button-solid" aria-disabled={busy || undefined}>
        {t(busy ? "teacher.saving" : "teacher.classes.create")}
      </button>
      <div className="t-live t-form-wide" role="alert">
        {problem && <p className="notice notice-error">{t(`teacher.classes.problem.${problem}`, { max: maxStudents })}</p>}
      </div>
    </form>
  );
}
