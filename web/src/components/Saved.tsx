"use client";
import type { Opportunity } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { eligibility } from "@/lib/geo";
import { useProfile, useSaved } from "@/lib/prefs";
import Card from "./Card";

export default function Saved({ items }: { items: Opportunity[] }) {
  const { t } = useI18n();
  const { ids } = useSaved();
  const [profile] = useProfile();
  const mine = items.filter((o) => ids.includes(o.id))
    .sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"));
  return (
    <main className="mx-auto max-w-7xl px-4 pt-14 sm:px-6">
      <h1 className="text-[clamp(2.2rem,5vw,4rem)] font-semibold tracking-[-0.04em]">
        <span className="font-serif font-medium italic text-accent">♡</span> {t.savedTitle}
      </h1>
      {mine.length ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {mine.map((o, i) => <Card key={o.id} o={o} e={eligibility(o, profile.citizen)} i={i} />)}
        </div>
      ) : (
        <div className="mt-10 rounded-3xl border border-dashed border-line-2 p-16 text-center text-muted">{t.savedEmpty}</div>
      )}
    </main>
  );
}
