"use client";
import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { useSaved } from "@/lib/prefs";

export function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Openly">
      <span className="relative grid size-8 place-items-center rounded-[10px] bg-accent text-accent-ink transition-transform duration-500 group-hover:rotate-[-8deg]">
        {/* An open door */}
        <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
          <path d="M5 21V4h9" />
          <path d="M14 4 19 6v15l-5-2z" fill="currentColor" />
          <path d="M3 21h18" strokeLinecap="round" />
        </svg>
      </span>
      <span className="text-[19px] font-semibold tracking-[-0.03em]">Openly</span>
    </Link>
  );
}

export default function Header() {
  const { lang, setLang, t } = useI18n();
  const { ids } = useSaved();
  return (
    <header className="sticky top-0 z-40 border-b border-line/60 bg-bg/60 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link href="/saved" className="flex items-center gap-2 rounded-full border border-line px-3.5 py-1.5 text-sm text-muted transition hover:border-line-2 hover:text-text">
            <span aria-hidden>♡</span>
            <span className="hidden sm:inline">{t.savedTitle}</span>
            {ids.length > 0 && (
              <span className="grid min-w-5 place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-accent-ink">{ids.length}</span>
            )}
          </Link>
          <div className="flex rounded-full border border-line p-0.5 text-xs font-semibold">
            {(["uk", "en"] as const).map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`rounded-full px-2.5 py-1 uppercase transition ${lang === l ? "bg-text text-bg" : "text-muted hover:text-text"}`}
              >
                {l === "uk" ? "UA" : "EN"}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </header>
  );
}
