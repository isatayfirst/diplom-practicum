"use client";

import { useId, useRef, useState } from "react";
import { useT } from "@/components/LocaleProvider";
import ProjectChart from "@/components/ProjectChart";
import {
  LIMITS,
  MAX_ROWS,
  MIN_ROWS,
  parseRowValue,
  PROJECT_TOPICS,
  projectProblem,
  type ProjectFields,
  type ProjectProblem,
  type ProjectRow,
  type ProjectTopic,
} from "@/lib/project-rules";
import type { Project } from "@/lib/projects";

type EditRow = { key: number; label: string; value: string };
type Message = "saved" | "sent" | "network" | "limit" | "unauthorized" | ProjectProblem | null;

const REQUEST_TIMEOUT_MS = 15000;
const PROBLEMS: readonly unknown[] = ["title", "rows", "row", "question", "conclusion"];

function startRows(project: Project | null): EditRow[] {
  const rows = (project?.rows ?? []).map((row, key) => ({ key, label: row.label, value: String(row.value).replace(".", ",") }));
  while (rows.length < MIN_ROWS) rows.push({ key: rows.length, label: "", value: "" });
  return rows;
}

// Навык N8: свой вопрос → свои данные → диаграмма → вывод. Проверяет учитель.
export default function ProjectEditor({ project }: { project: Project | null }) {
  const t = useT();
  const base = useId();
  const [topic, setTopic] = useState<ProjectTopic>(project?.topic ?? "budget");
  const [title, setTitle] = useState(project?.title ?? "");
  const [question, setQuestion] = useState(project?.question ?? "");
  const [unit, setUnit] = useState(project?.unit ?? "");
  const [conclusion, setConclusion] = useState(project?.conclusion ?? "");
  const [rows, setRows] = useState<EditRow[]>(() => startRows(project));
  const [id, setId] = useState(project?.id ?? null);
  const [locked, setLocked] = useState(project !== null && project.status !== "draft");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);
  const nextKey = useRef(rows.length);

  const filled = rows.filter((row) => row.label.trim() !== "" || row.value.trim() !== "");
  const good: ProjectRow[] = filled.flatMap((row) => {
    const value = parseRowValue(row.value);
    return row.label.trim() && value !== null ? [{ label: row.label.trim(), value }] : [];
  });
  const broken = new Set(filled.filter((row) => !row.label.trim() || parseRowValue(row.value) === null).map((row) => row.key));

  const field = (name: string) => `${base}-${name}`;
  const focus = (name: string) => document.getElementById(field(name))?.focus();

  function change(key: number, patch: Partial<EditRow>) {
    setMessage(null);
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)));
  }

  function addRow() {
    const key = nextKey.current++;
    setRows((current) => [...current, { key, label: "", value: "" }]);
    requestAnimationFrame(() => focus(`label-${key}`));
  }

  function removeRow(key: number) {
    const index = rows.findIndex((row) => row.key === key);
    const neighbour = rows[index + 1] ?? rows[index - 1];
    setRows((current) => current.filter((row) => row.key !== key));
    requestAnimationFrame(() => neighbour && focus(`label-${neighbour.key}`));
  }

  async function save(submit: boolean) {
    if (busy) return;
    const fields: ProjectFields = {
      topic,
      title: title.trim(),
      question: question.trim(),
      unit: unit.trim(),
      rows: good,
      conclusion: conclusion.trim(),
    };
    // Недописанная строка важнее «мало строк»: ученик видит, какую именно поправить.
    const missing = projectProblem(fields, submit);
    const problem = broken.size > 0 && missing !== "title" && missing !== "question" ? "row" : missing;
    if (problem) {
      setMessage(problem);
      const target = problem === "row" ? `label-${[...broken][0]}` : problem === "rows" ? `label-${rows[0].key}` : problem;
      requestAnimationFrame(() => focus(target));
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(id ? `/api/projects/${id}` : "/api/projects", {
        method: id ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...fields, submit }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) {
        setMessage(response.status === 409 ? "limit" : response.status === 401 ? "unauthorized" : "network");
        return;
      }
      const saved = (await response.json()) as { id: string };
      if (!id) {
        // Новая работа получила адрес: повторное сохранение изменит её, а не создаст вторую.
        // Страницу не перечитываем: смена адреса пересоздала бы форму и стёрла сообщение.
        setId(saved.id);
        window.history.replaceState(null, "", `/my-data/${saved.id}`);
      }
      setMessage(submit ? "sent" : "saved");
      setLocked(submit);
    } catch {
      setMessage("network");
    } finally {
      setBusy(false);
    }
  }

  const status = (
    <div role="status" className="answer-status-region">
      {message && (
        <p className={message === "saved" || message === "sent" ? "answer-status answer-status-correct" : "answer-status answer-status-incorrect"}>
          <span aria-hidden="true" className="answer-status-icon">
            {message === "saved" || message === "sent" ? "✓" : "!"}
          </span>
          <span>
            {PROBLEMS.includes(message)
              ? t(`data.problem.${message as ProjectProblem}`, { min: MIN_ROWS })
              : t(`data.message.${message as "saved"}`)}
          </span>
        </p>
      )}
    </div>
  );

  if (locked) {
    return (
      <div className="editor">
        <section className="editor-part">
          <h2>{t("data.question")}</h2>
          <p className="keep-lines">{question}</p>
        </section>
        <ProjectChart t={t} title={title} unit={unit} rows={good} />
        <section className="editor-part">
          <h2>{t("data.conclusion")}</h2>
          <p className="keep-lines">{conclusion}</p>
        </section>
        <p className="notice">{t(project?.status === "scored" && message !== "sent" ? "data.scoredNote" : "data.sentNote")}</p>
        {status}
        <button
          type="button"
          className="button-outline"
          onClick={() => {
            setLocked(false);
            setMessage(null);
            requestAnimationFrame(() => focus("title"));
          }}
        >
          {t("data.edit")}
        </button>
        <p className="answer-hint">{t("data.editNote")}</p>
      </div>
    );
  }

  const sum = good.reduce((total, row) => total + row.value, 0);
  const number = (value: number) => String(Number(value.toFixed(2))).replace(".", ",");

  return (
    <form
      className="editor"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void save(false);
      }}
    >
      <section className="editor-part">
        <h2>{t("data.part1")}</h2>
        <fieldset className="topic-set">
          <legend className="answer-label">{t("data.topicLabel")}</legend>
          {PROJECT_TOPICS.map((value) => (
            <label key={value} className="answer-option">
              <input type="radio" name={field("topic")} checked={topic === value} onChange={() => setTopic(value)} />
              <span>{t(`data.topic.${value}`)}</span>
            </label>
          ))}
        </fieldset>
        <label className="answer-label" htmlFor={field("title")}>
          {t("data.titleLabel")}
        </label>
        <input
          id={field("title")}
          className="answer-field"
          maxLength={LIMITS.title}
          value={title}
          placeholder={t(`data.titleExample.${topic}`)}
          aria-invalid={message === "title"}
          onChange={(event) => setTitle(event.target.value)}
        />
        <label className="answer-label" htmlFor={field("question")}>
          {t("data.questionLabel")}
        </label>
        <textarea
          id={field("question")}
          className="answer-field"
          rows={2}
          maxLength={LIMITS.question}
          value={question}
          aria-describedby={field("question-hint")}
          aria-invalid={message === "question"}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <p id={field("question-hint")} className="answer-hint">
          {t(`data.questionExample.${topic}`)}
        </p>
      </section>

      <section className="editor-part">
        <h2>{t("data.part2")}</h2>
        <label className="answer-label" htmlFor={field("unit")}>
          {t("data.unitLabel")}
        </label>
        <input
          id={field("unit")}
          className="answer-field unit-field"
          maxLength={LIMITS.unit}
          value={unit}
          placeholder={t(`data.unitExample.${topic}`)}
          onChange={(event) => setUnit(event.target.value)}
        />
        <p className="answer-hint">{t("data.rowsHint", { min: MIN_ROWS, max: MAX_ROWS })}</p>
        <ol className="row-list">
          {rows.map((row, index) => (
            <li key={row.key} className="row-edit">
              <input
                id={field(`label-${row.key}`)}
                className="answer-field"
                maxLength={LIMITS.label}
                value={row.label}
                aria-label={t("data.rowLabel", { number: index + 1 })}
                aria-invalid={message === "row" && broken.has(row.key)}
                placeholder={index === 0 ? t(`data.rowExample.${topic}`) : undefined}
                onChange={(event) => change(row.key, { label: event.target.value })}
              />
              <input
                className="answer-field row-value"
                inputMode="decimal"
                autoComplete="off"
                value={row.value}
                aria-label={t("data.rowValue", { number: index + 1 })}
                aria-invalid={message === "row" && broken.has(row.key)}
                placeholder={index === 0 ? "0" : undefined}
                onChange={(event) => change(row.key, { value: event.target.value })}
              />
              <button
                type="button"
                className="row-remove"
                aria-label={t("data.rowRemove", { number: index + 1 })}
                onClick={() => removeRow(row.key)}
                disabled={rows.length === 1}
              >
                <span aria-hidden="true">✕</span>
              </button>
            </li>
          ))}
        </ol>
        {rows.length < MAX_ROWS && (
          <button type="button" className="button-outline" onClick={addRow}>
            {t("data.rowAdd")}
          </button>
        )}
      </section>

      {good.length > 0 && (
        <>
          <ProjectChart t={t} title={title} unit={unit} rows={good} />
          <details className="rule">
            <summary>{t("data.check")}</summary>
            <p>
              {t("data.checkValues", {
                sum: number(sum),
                avg: number(sum / good.length),
                max: number(Math.max(...good.map((row) => row.value))),
                min: number(Math.min(...good.map((row) => row.value))),
              })}
            </p>
          </details>
        </>
      )}

      <section className="editor-part">
        <h2>{t("data.part3")}</h2>
        <label className="answer-label" htmlFor={field("conclusion")}>
          {t("data.conclusionLabel")}
        </label>
        <textarea
          id={field("conclusion")}
          className="answer-field"
          rows={4}
          maxLength={LIMITS.conclusion}
          value={conclusion}
          aria-describedby={field("conclusion-hint")}
          aria-invalid={message === "conclusion"}
          onChange={(event) => setConclusion(event.target.value)}
        />
        <p id={field("conclusion-hint")} className="answer-hint">
          {t("data.conclusionHint")}
        </p>
      </section>

      {status}
      <div className="editor-actions">
        <button type="submit" className="button-outline" aria-disabled={busy}>
          {t("data.saveDraft")}
        </button>
        <button type="button" className="answer-submit" aria-disabled={busy} onClick={() => void save(true)}>
          {t("data.submit")}
        </button>
      </div>
    </form>
  );
}
