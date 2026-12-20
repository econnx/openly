"use client";
import { useI18n } from "@/lib/i18n";
import { Logo } from "./Header";

export default function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-sm text-muted">{t.tagline}</p>
        </div>
        <p className="max-w-md text-xs leading-relaxed text-faint">{t.disclaimer}</p>
      </div>
    </footer>
  );
}
