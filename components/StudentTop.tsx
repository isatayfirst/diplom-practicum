import Link from "next/link";
import LangSwitch from "@/components/LangSwitch";
import { getT } from "@/lib/messages";

export type StudentSection = "home" | "skills" | "data";

const LINKS = [
  { section: "home", href: "/", key: "nav.tasks" },
  { section: "skills", href: "/skills", key: "nav.skills" },
  { section: "data", href: "/my-data", key: "nav.data" },
] as const;

// Верх страницы ученика: разделы, язык и выход. У контрольного класса разделов нет: только тесты.
export default async function StudentTop({ current, sections = true }: { current?: StudentSection; sections?: boolean }) {
  const t = await getT();
  return (
    <div className="student-top">
      {sections && (
        <nav className="student-nav" aria-label={t("nav.label")}>
          {LINKS.map((link) => (
            <Link key={link.section} href={link.href} aria-current={current === link.section ? "page" : undefined}>
              {t(link.key)}
            </Link>
          ))}
        </nav>
      )}
      <div className="student-tools">
        <LangSwitch />
        {/* Обычная форма: выход работает и без JS. */}
        <form action="/api/logout" method="post">
          <button type="submit" className="logout-button">
            {t("nav.logout")}
          </button>
        </form>
      </div>
    </div>
  );
}
