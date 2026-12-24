"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useT } from "@/components/LocaleProvider";
import type { ErrorCode } from "@/lib/check";
import type { SkillCode } from "@/lib/mastery";
import type { MessageKey, TFn } from "@/lib/t";

type AnswerType = "number" | "choice" | "text";
type Status =
  | "idle"
  | "checking"
  | "correct"
  | "incorrect"
  | "invalid_format"
  | "teacher"
  | "network"
  | "server"
  | "unauthorized"
  | "rateLimited";

type AnswerPanelProps = {
  orderNo: number;
  answerType: AnswerType;
  options: string[];
  skill: SkillCode | null;
  textSent: boolean;
  textMaxLength: number;
  // задача уже решена раньше: сначала показываем итог и кнопку «пройти ещё раз»
  solved: boolean;
  startRetake: boolean;
  explain: string | null;
  hasHint: boolean;
  hint: string | null;
  next: { href: string; label: string };
};

const REQUEST_TIMEOUT_MS = 15000;

const invalidMessage: Record<AnswerType, MessageKey> = {
  number: "answer.invalidNumber",
  choice: "answer.invalidChoice",
  text: "answer.invalidText",
};

const statusIcon: Record<Exclude<Status, "idle">, string> = {
  checking: "…",
  correct: "✓",
  incorrect: "✕",
  invalid_format: "!",
  teacher: "✎",
  network: "!",
  server: "!",
  unauthorized: "!",
  rateLimited: "…",
};

function statusMessage(t: TFn, status: Exclude<Status, "idle">, answerType: AnswerType): string {
  if (status === "invalid_format") return t(invalidMessage[answerType]);
  if (status === "checking" && answerType === "text") return t("answer.sending");
  return t(`answer.${status}`);
}

function failureStatus(code: number): Status {
  if (code === 401) return "unauthorized";
  if (code === 429) return "rateLimited";
  return code >= 500 ? "server" : "network";
}

async function post(url: string, body: unknown): Promise<Response> {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
}

export default function AnswerPanel(props: AnswerPanelProps) {
  const { orderNo, answerType, options, skill, textMaxLength, next } = props;
  const t = useT();
  const fieldId = useId();
  const hintId = useId();
  const statusId = useId();
  const [answer, setAnswer] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorCode, setErrorCode] = useState<ErrorCode | null>(null);
  const [explain, setExplain] = useState(props.explain);
  const [sent, setSent] = useState(props.textSent);
  const [review, setReview] = useState(props.solved && !props.startRetake);
  const [hint, setHint] = useState(props.hint);
  const [hintStatus, setHintStatus] = useState<"idle" | "loading" | "error">("idle");
  const lastRequest = useRef(0);
  const openedAt = useRef(0);
  const panelRef = useRef<HTMLFormElement>(null);
  const nextRef = useRef<HTMLAnchorElement>(null);
  const hintRef = useRef<HTMLParagraphElement>(null);
  const formStart = useRef<HTMLDivElement>(null);

  useEffect(() => {
    openedAt.current = performance.now();
  }, []);

  // Высота нижней панели нужна стилям, чтобы фокус не оказывался под ней.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--answer-panel-height", `${panel.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(panel);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--answer-panel-height");
    };
  }, []);

  const done = status === "correct";
  const invalid = status === "incorrect" || status === "invalid_format";
  const describedBy = answerType === "choice" ? statusId : `${hintId} ${statusId}`;
  // Отправленный вывод остаётся отмеченным, пока ученик пишет новый.
  const shownStatus = status === "idle" && sent ? "teacher" : status;

  function changeAnswer(value: string) {
    // Вердикт относится к прежнему ответу, а запрос в пути уже не нужен.
    lastRequest.current += 1;
    setAnswer(value);
    setStatus("idle");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (status === "checking" || done || review) return;

    const request = ++lastRequest.current;
    setStatus("checking");

    let result: Status = "network";
    let code: ErrorCode | null = null;
    let text: string | null = null;
    try {
      const response = await post("/api/answer", {
        orderNo,
        answer,
        timeSpentMs: Math.round(performance.now() - openedAt.current),
      });
      if (response.ok) {
        const data = (await response.json()) as { verdict: Status; errorCode?: ErrorCode | null; explain?: string | null };
        result = data.verdict;
        code = data.errorCode ?? null;
        text = data.explain ?? null;
      } else {
        result = failureStatus(response.status);
      }
    } catch {
      result = "network";
    }

    if (request !== lastRequest.current) return;
    setStatus(result);
    setErrorCode(code);
    if (result === "correct") {
      setExplain(text);
      // Кнопка «Тексеру» исчезает: фокус переходит на следующий шаг, а не теряется.
      requestAnimationFrame(() => nextRef.current?.focus());
    }
    if (result === "teacher") {
      setSent(true);
      setAnswer("");
    }
  }

  async function openHint() {
    if (hintStatus === "loading") return;
    setHintStatus("loading");
    try {
      const response = await post("/api/hint", { orderNo });
      if (!response.ok) throw new Error("hint");
      setHint(((await response.json()) as { hint: string }).hint);
      setHintStatus("idle");
      requestAnimationFrame(() => hintRef.current?.focus());
    } catch {
      setHintStatus("error");
    }
  }

  function retake() {
    setReview(false);
    setExplain(null);
    openedAt.current = performance.now();
    requestAnimationFrame(() => formStart.current?.querySelector<HTMLElement>("input, textarea")?.focus());
  }

  const nextLink = (
    <Link ref={nextRef} className="next-link" href={next.href}>
      {next.label}
    </Link>
  );

  if (review) {
    return (
      <form ref={panelRef} className="answer-panel" onSubmit={(event) => event.preventDefault()}>
        <p className="answer-status answer-status-correct">
          <span aria-hidden="true" className="answer-status-icon">
            ✓
          </span>
          <span>{t("answer.alreadySolved")}</span>
        </p>
        {explain && <p className="answer-explain">{explain}</p>}
        {nextLink}
        <button type="button" className="button-outline" onClick={retake}>
          {t("answer.retake")}
        </button>
        <p className="answer-hint">{t("answer.retakeNote")}</p>
      </form>
    );
  }

  return (
    <form ref={panelRef} className="answer-panel" onSubmit={submit} noValidate>
      <div ref={formStart} className="answer-body">
        {answerType === "choice" && (
          <fieldset className="answer-options" role="radiogroup" aria-invalid={invalid} aria-describedby={describedBy} disabled={done}>
            <legend>{t("answer.choiceLabel")}</legend>
            {options.map((option) => (
              <label key={option} className="answer-option">
                <input
                  type="radio"
                  name={fieldId}
                  value={option}
                  checked={answer === option}
                  onChange={() => changeAnswer(option)}
                />
                <span>{option}</span>
              </label>
            ))}
          </fieldset>
        )}

        {answerType === "number" && (
          <>
            <label className="answer-label" htmlFor={fieldId}>
              {t("answer.numberLabel")}
            </label>
            <input
              id={fieldId}
              className="answer-field"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={answer}
              readOnly={done}
              onChange={(event) => changeAnswer(event.target.value)}
              aria-invalid={invalid}
              aria-describedby={describedBy}
            />
            <p id={hintId} className="answer-hint">
              {t("answer.numberHint")}
            </p>
          </>
        )}

        {answerType === "text" && (
          <>
            <label className="answer-label" htmlFor={fieldId}>
              {t("answer.textLabel")}
            </label>
            <textarea
              id={fieldId}
              className="answer-field"
              rows={3}
              maxLength={textMaxLength}
              value={answer}
              onChange={(event) => changeAnswer(event.target.value)}
              aria-invalid={invalid}
              aria-describedby={describedBy}
            />
            <p id={hintId} className="answer-hint">
              {t("answer.textHint", { max: textMaxLength })}
            </p>
          </>
        )}
      </div>

      <div id={statusId} role="status" className="answer-status-region">
        {shownStatus !== "idle" && (
          <p className={`answer-status answer-status-${shownStatus}`}>
            <span aria-hidden="true" className="answer-status-icon">
              {statusIcon[shownStatus]}
            </span>
            <span>
              {statusMessage(t, shownStatus, answerType)}
              {shownStatus === "unauthorized" && (
                <>
                  {" "}
                  <Link href="/login">{t("answer.loginLink")}</Link>
                </>
              )}
              {shownStatus === "incorrect" && (
                <span className="answer-tip">
                  {errorCode ? t(`error.${errorCode}.tip`) : skill ? t(`feedback.${skill}`) : t("feedback.common")}
                </span>
              )}
            </span>
          </p>
        )}
        {done && explain && (
          <p className="answer-explain">
            <strong>{t("answer.why")}</strong> {explain}
          </p>
        )}
      </div>

      {done ? (
        nextLink
      ) : (
        <>
          <div className="answer-buttons">
            <button type="submit" className="answer-submit" aria-disabled={status === "checking"}>
              {t(answerType === "text" ? "answer.submitText" : "answer.submit")}
            </button>
            {props.hasHint && !hint && (
              <button
                type="button"
                className="button-outline"
                onClick={openHint}
                aria-disabled={hintStatus === "loading"}
                aria-describedby={`${hintId}-note`}
              >
                {t("hint.open")}
              </button>
            )}
          </div>
          {hint ? (
            <p ref={hintRef} tabIndex={-1} className="hint-box">
              <strong>{t("hint.title")}</strong> {hint}
            </p>
          ) : (
            props.hasHint && (
              <p id={`${hintId}-note`} className="answer-hint">
                {t("hint.note")}
              </p>
            )
          )}
          <div role="alert">{hintStatus === "error" && <p className="notice notice-error">{t("hint.error")}</p>}</div>
          {sent && nextLink}
        </>
      )}
    </form>
  );
}
