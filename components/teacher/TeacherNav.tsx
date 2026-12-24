"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useT } from "@/components/LocaleProvider";

export type ClassOption = { code: string; label: string; studyGroup: "experimental" | "control" };

// learners: раздел только для класса с задачами, у контрольного класса его нет.
const LINKS = [
  { href: "/teacher", key: "teacher.nav.overview", learners: false },
  { href: "/teacher/students", key: "teacher.nav.students", learners: false },
  { href: "/teacher/assign", key: "teacher.nav.assign", learners: true },
  { href: "/teacher/review", key: "teacher.nav.review", learners: true },
  { href: "/teacher/tests", key: "teacher.nav.tests", learners: false },
  { href: "/teacher/classes", key: "teacher.nav.classes", learners: false },
] as const;

export default function TeacherNav({
  classes,
  current,
  langSwitch,
}: {
  classes: ClassOption[];
  current: string | null;
  langSwitch: ReactNode;
}) {
  const t = useT();
  const pathname = usePathname();
  const router = useRouter();
  const search = useSearchParams();
  const [leaving, setLeaving] = useState(false);
  // Выбранный класс живёт в адресе (?class=код): страницы читают его на сервере.
  // Неизвестный или архивный код страницы заменяют первым классом: список показывает то же самое.
  const asked = search.get("class");
  const selected = classes.some((item) => item.code === asked) ? asked! : (current ?? "");
  const control = classes.find((item) => item.code === selected)?.studyGroup === "control";
  // Карточка ученика при смене класса ведёт к списку: такого номера в другом классе может не быть.
  const classPage = pathname.startsWith("/teacher/students/") ? "/teacher/students" : pathname;
  const isCurrent = (href: string) => pathname === href || (href !== "/teacher" && pathname.startsWith(`${href}/`));
  const query = selected ? `?class=${encodeURIComponent(selected)}` : "";

  async function logout() {
    setLeaving(true);
    try {
      await fetch("/api/teacher/logout", { method: "POST" });
    } finally {
      router.replace("/teacher/login");
      router.refresh();
    }
  }

  return (
    <aside className="t-side no-print">
      <div className="t-brand">
        <span className="t-brand-mark" aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
          </svg>
        </span>
        <span>
          <span className="t-brand-name">{t("teacher.brand")}</span>
          <span className="t-brand-role">{t("teacher.role")}</span>
        </span>
      </div>

      {classes.length > 0 && (
        <div className="t-field">
          <label htmlFor="teacher-class">{t("teacher.class")}</label>
          <select
            id="teacher-class"
            aria-describedby="teacher-class-hint"
            className="t-select"
            value={selected}
            onChange={(event) => router.push(`${classPage}?class=${encodeURIComponent(event.target.value)}`)}
          >
            {classes.map((item) => (
              <option key={item.code} value={item.code}>
                {t("teacher.classOption", { label: item.label, group: t(`teacher.group.${item.studyGroup}`) })}
              </option>
            ))}
          </select>
          <p id="teacher-class-hint" className="t-field-hint">
            {t("teacher.classHint")}
          </p>
        </div>
      )}

      <nav aria-label={t("teacher.nav.label")} className="t-nav">
        {LINKS.filter((link) => !link.learners || !control).map((link) => (
          <Link key={link.href} href={`${link.href}${query}`} aria-current={isCurrent(link.href) ? "page" : undefined}>
            {t(link.key)}
          </Link>
        ))}
      </nav>

      {langSwitch}

      <button type="button" className="t-logout" onClick={logout} disabled={leaving}>
        {t("teacher.logout")}
      </button>
    </aside>
  );
}
