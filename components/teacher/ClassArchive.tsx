"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/LocaleProvider";
import ConfirmDialog from "@/components/teacher/ConfirmDialog";
import { postJson } from "@/components/teacher/post";

// Архив закрывает ученикам вход, поэтому спрашиваем. Возврат ничего не ломает: без вопроса.
export default function ClassArchive({ classId, label, active }: { classId: string; label: string; active: boolean }) {
  const t = useT();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function send(next: boolean) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const result = await postJson("/api/teacher/classes/active", { classId, active: next });
    setBusy(false);
    if (result.ok) {
      setAsking(false);
      router.refresh();
    } else setFailed(true);
  }

  const error = <div role="alert">{failed && <p className="notice notice-error">{t("teacher.saveError")}</p>}</div>;

  return (
    <>
      <button
        type="button"
        className="t-button t-button-outline"
        aria-label={`${t(active ? "teacher.classes.archive" : "teacher.classes.restore")}: ${label}`}
        aria-disabled={busy || undefined}
        onClick={() => (active ? setAsking(true) : void send(true))}
      >
        {t(active ? "teacher.classes.archive" : "teacher.classes.restore")}
      </button>
      {!asking && error}
      <ConfirmDialog
        open={asking}
        title={t("teacher.classes.archiveTitle", { label })}
        titleId={`archive-${classId}`}
        confirmLabel={t(busy ? "teacher.saving" : "teacher.classes.archive")}
        cancelLabel={t("teacher.students.excludeCancel")}
        busy={busy}
        onConfirm={() => void send(false)}
        onClose={() => {
          if (!busy) setAsking(false);
        }}
      >
        <p>{t("teacher.classes.archiveBody")}</p>
        {asking && error}
      </ConfirmDialog>
    </>
  );
}
