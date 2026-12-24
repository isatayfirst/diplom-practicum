"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/LocaleProvider";
import { postJson } from "@/components/teacher/post";

export default function CancelAssignment({ id, label }: { id: string; label: string }) {
  const t = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function cancel() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    // 404: назначение уже снято в другой вкладке, список просто обновится.
    const result = await postJson("/api/teacher/assignments/cancel", { id });
    setBusy(false);
    if (result.ok || result.status === 404) router.refresh();
    else setFailed(true);
  }

  return (
    <>
      <button type="button" className="t-button t-button-outline" onClick={cancel} aria-disabled={busy || undefined} aria-label={label}>
        {t("teacher.assign.cancel")}
      </button>
      <span role="alert">{failed && t("teacher.saveError")}</span>
    </>
  );
}
