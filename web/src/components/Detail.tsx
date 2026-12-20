"use client";
import Link from "next/link";
import type { Opportunity } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { countryName, eligibility, flag } from "@/lib/geo";
import { useProfile } from "@/lib/prefs";
import Subscribe from "./Subscribe";
import { Countdown, EligibilityBadge, SaveButton, TYPE_COLOR, TypeChip } from "./Card";

function downloadIcs(o: Opportunity) {
  if (!o.deadline) return;
  const d = o.deadline.replaceAll("-", "");
  const ics = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Openly//EN", "BEGIN:VEVENT",
    `UID:${o.id}@openly`, `DTSTART;VALUE=DATE:${d}`, `SUMMARY:⏰ ${o.title} — deadline`,
    `DESCRIPTION:${o.apply_url ?? o.source_url}`,
    "BEGIN:VALARM", "TRIGGER:-P7D", "ACTION:DISPLAY", "DESCRIPTION:7 days left", "END:VALARM",
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:1 day left", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR",
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = `${o.id}.ics`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export default function Detail({ o }: { o: Opportunity }) {
  const { t, lang } = useI18n();
  const [profile] = useProfile();
  const e = eligibility(o, profile.citizen);
  const fmt = (s?: string | null) => s ? new Date(s + "T12:00:00").toLocaleDateString(lang === "uk" ? "uk-UA" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "—";
  const who = o.citizenship.includes("ALL") ? t.everyone : o.citizenship.map((c) => c.length === 2 ? `${flag(c)} ${countryName(c, lang)}` : c).join(", ");
  const age = o.age_min || o.age_max ? `${o.age_min ?? "…"}–${o.age_max ?? "…"}` : null;
  const facts: [string, React.ReactNode][] = [
    [t.deadline, fmt(o.deadline)],
    [t.where, o.host_countries.map((c) => `${flag(c)} ${countryName(c, lang)}`).join(", ") || "—"],
    [t.who, who],
    [t.level, o.levels.map((l) => t.levelNames[l]).join(", ") || "—"],
    ...(age ? [[t.age, age] as [string, string]] : []),
    ...(o.start_date ? [[t.start, fmt(o.start_date)] as [string, string]] : []),
    ...(o.language ? [[t.lang, o.language.toUpperCase()] as [string, string]] : []),
  ];
  const c = TYPE_COLOR[o.type];

  return (
    <main className="mx-auto max-w-5xl px-4 pt-10 sm:px-6">
      <Link href="/" className="text-sm text-muted transition hover:text-text">{t.back}</Link>

      <div className="fade-up relative mt-6 overflow-hidden rounded-[32px] border border-line-2 bg-surface p-6 backdrop-blur-xl sm:p-10">
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full blur-3xl" style={{ background: `color-mix(in srgb, ${c} 25%, transparent)` }} />
        <div className="relative flex items-start justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <TypeChip type={o.type} />
            {o.funding && <span className="rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-muted">{t.funding[o.funding]}</span>}
          </div>
          <SaveButton id={o.id} />
        </div>
        <h1 className="relative mt-6 text-[clamp(2rem,5vw,3.6rem)] font-semibold leading-[1.02] tracking-[-0.04em] text-balance">{o.title}</h1>
        {o.organizer && <p className="relative mt-3 text-lg text-muted">{o.organizer}</p>}
        <p className="relative mt-6 max-w-3xl text-lg leading-relaxed">{lang === "uk" ? o.summary_uk : o.summary_en}</p>

        <div className="relative mt-8 grid gap-4 sm:grid-cols-[1.2fr_1fr]">
          <div className="rounded-3xl border border-line bg-bg/40 p-5">
            <p className="text-xs uppercase tracking-widest text-faint">{t.benefit}</p>
            <p className="mt-2 font-serif text-2xl italic leading-snug">{(lang === "uk" ? o.benefit_uk : o.benefit_en) || "—"}</p>
          </div>
          <div className="flex flex-col justify-between gap-3 rounded-3xl border border-line bg-bg/40 p-5">
            <p className="text-xs uppercase tracking-widest text-faint">{t.deadline}</p>
            <Countdown deadline={o.deadline} big />
            <EligibilityBadge e={e} />
          </div>
        </div>

        <div className="relative mt-8 flex flex-col gap-3 sm:flex-row">
          {(
            <a href={o.apply_url ?? o.source_url} target="_blank" rel="noopener" className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent px-7 py-3.5 font-semibold text-accent-ink transition hover:brightness-110 active:scale-[0.98]">
              {o.apply_url ? t.apply : `${t.more} ${o.source_name}`}
              <span className="transition-transform group-hover:translate-x-1">→</span>
            </a>
          )}
          {o.deadline && (
            <button onClick={() => downloadIcs(o)} className="inline-flex items-center justify-center gap-2 rounded-full border border-line-2 px-6 py-3.5 font-medium transition hover:border-text">
              <span aria-hidden>📅</span>{t.calendar}
            </button>
          )}
        </div>
      </div>

      {o.deadline && <div className="fade-up mt-6" style={{ animationDelay: "60ms" }}><Subscribe variant="deadline" id={o.id} /></div>}

      <dl className="fade-up mt-6 grid gap-px overflow-hidden rounded-3xl border border-line bg-line sm:grid-cols-2" style={{ animationDelay: "100ms" }}>
        {facts.map(([k, v], i) => (
          <div key={k} className={`bg-bg p-5 ${i === facts.length - 1 && facts.length % 2 ? "sm:col-span-2" : ""}`}>
            <dt className="text-xs uppercase tracking-widest text-faint">{k}</dt>
            <dd className="mt-1.5 text-[15px] leading-relaxed">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 text-sm text-faint">
        {t.source}{" "}
        <a href={o.source_url} target="_blank" rel="noopener nofollow" className="underline decoration-line-2 underline-offset-4 hover:text-muted">{o.source_name}</a>
        {" · "}{t.updated} {o.found_at.slice(0, 10)}
      </p>
    </main>
  );
}
