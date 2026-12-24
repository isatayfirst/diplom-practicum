"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/LocaleProvider";
import { postJson } from "@/components/teacher/post";

type Message = "saved" | "pick" | "stale" | "error" | null;

// Оценка 0–2: одна форма для выводов и для работ «Менің деректерім».
export default function ScoreForm({ name, url, body, score: initial }: { name: string; url: string; body: Record<string, unknown>; score: number | null }) {
  const t = useT();
  const router = useRouter();
  const [score, setScore] = useState<number | null>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  async function save() {
    if (busy) return;
    if (score === null) {
      setMessage("pick");
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await postJson(url, { ...body, score });
    setBusy(false);
    setMessage(result.ok ? "saved" : result.status === 409 ? "stale" : "error");
    if (result.ok) router.refresh();
  }

  return (
    <>
      <fieldset className="t-score-set">
        <legend>{t("teacher.grade.scoreLegend")}</legend>
        {[0, 1, 2].map((value) => (
          <label key={value} className="t-score-option">
            <input
              type="radio"
              name={name}
              checked={score === value}
              onChange={() => {
                setScore(value);
                setMessage(null);
              }}
            />
            {value}
          </label>
        ))}
        <button type="button" className="t-button t-button-solid" onClick={save} aria-disabled={busy || undefined}>
          {busy ? t("teacher.grade.saving") : t("teacher.grade.save")}
        </button>
      </fieldset>
      <div className="t-live" role="status">
        {message !== null && <p className={message === "saved" ? "t-ok" : "notice notice-error"}>{t(`teacher.grade.${message}`)}</p>}
      </div>
    </>
  );
}
