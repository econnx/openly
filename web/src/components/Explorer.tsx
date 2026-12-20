"use client";
import { useMemo, useState } from "react";
import type { Opportunity, OppType } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { CITIZENSHIPS, countryName, daysLeft, eligibility, flag } from "@/lib/geo";
import { useMounted, useProfile, useStored } from "@/lib/prefs";
import Card, { TYPE_COLOR } from "./Card";
import Subscribe from "./Subscribe";

const TYPES: OppType[] = ["scholarship", "exchange", "summer_school", "hackathon", "competition",
  "internship", "fellowship", "conference", "course", "volunteering", "grant"];
const LEVELS = ["any", "school", "bachelor", "master", "phd", "graduate"] as const;
const FIELDS = ["any", "it", "stem", "business", "economics", "social", "humanities", "arts", "law", "health", "environment", "media"] as const;

export default function Explorer({ items }: { items: Opportunity[] }) {
  const { t, lang } = useI18n();
  const mounted = useMounted();
  const [profile, setProfile] = useProfile();
  const [onlyMine, setOnlyMine] = useStored("openly.onlyMine", true);
  const [type, setType] = useState<OppType | "all">("all");
  const [q, setQ] = useState("");

  // Deadlines may pass between rebuilds: hide them in the browser too.
  const live = useMemo(() => items.filter((o) => !mounted || (daysLeft(o.deadline) ?? 0) >= 0), [items, mounted]);
  const scored = useMemo(() => live.map((o) => ({ o, e: eligibility(o, profile.citizen) })), [live, profile.citizen]);

  // Profile filters first; type chips and search apply on top, so chip counts stay meaningful.
  const base = useMemo(() => scored.filter(({ o, e }) => {
    if (onlyMine && e === "no") return false;
    if (profile.level !== "any" && o.levels.length && !o.levels.includes(profile.level as never)) return false;
    if (profile.field !== "any" && !o.fields.includes("any") && !o.fields.includes(profile.field)) return false;
    return true;
  }), [scored, onlyMine, profile.level, profile.field]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return base.filter(({ o }) => {
      if (type !== "all" && o.type !== type) return false;
      if (!needle) return true;
      const hay = [o.title, o.organizer, o.summary_en, o.summary_uk, ...o.host_countries.map((c) => countryName(c, lang))].join(" ").toLowerCase();
      return hay.includes(needle);
    }).sort((a, b) => {
      const rank = { yes: 0, maybe: 1, no: 2 };
      return rank[a.e] - rank[b.e] || (a.o.deadline ?? "9999").localeCompare(b.o.deadline ?? "9999");
    });
  }, [base, type, q, lang]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: base.length };
    for (const { o } of base) c[o.type] = (c[o.type] ?? 0) + 1;
    return c;
  }, [base]);

  const countries = new Set(live.flatMap((o) => o.host_countries).filter((c) => c !== "ONLINE")).size;
  const soon = mounted ? live.filter((o) => { const d = daysLeft(o.deadline); return d !== null && d >= 0 && d <= 7; }).length : 0;

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="grid-lines" aria-hidden />
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 sm:pt-24">
          <div className="fade-up mb-7 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs text-muted backdrop-blur">
            <span className="relative flex size-2"><span className="absolute inset-0 animate-ping rounded-full bg-accent/60" /><span className="relative size-2 rounded-full bg-accent" /></span>
            {live.length} {t.stats.live} · 🇺🇦 🇪🇺 🇺🇸
          </div>
          <h1 className="fade-up max-w-5xl text-[clamp(2.6rem,7.5vw,6.2rem)] font-semibold leading-[0.98] tracking-[-0.045em] text-balance" style={{ animationDelay: "60ms" }}>
            {t.heroA}{" "}
            <span className="rotator font-serif font-medium italic tracking-[-0.02em]">
              {t.rotating.map((w, i) => (
                <span key={w} style={{ animationDelay: `${i * 2.5}s` }}><span className="shine pr-[0.08em]">{w}</span></span>
              ))}
            </span>
            <br />
            <span className="text-muted">{t.heroB}</span>
          </h1>
          <p className="fade-up mt-7 max-w-xl text-lg leading-relaxed text-muted" style={{ animationDelay: "120ms" }}>{t.heroSub}</p>

          {/* "I am…" sentence filter */}
          <div className="fade-up mt-10 rounded-[28px] border border-line-2 bg-surface p-5 shadow-[0_30px_80px_-30px_rgba(198,255,61,0.25)] backdrop-blur-xl sm:p-7" style={{ animationDelay: "180ms" }}>
            <p className="text-[clamp(1.25rem,2.6vw,1.9rem)] font-medium leading-[1.7] tracking-[-0.02em]">
              {t.iAm} {t.citizenOf}{" "}
              <select aria-label="citizenship" className="pill-select" value={profile.citizen} onChange={(e) => setProfile({ ...profile, citizen: e.target.value })}>
                {CITIZENSHIPS.map((c) => <option key={c} value={c}>{flag(c)} {countryName(c, lang)}</option>)}
              </select>
              , {t.study}{" "}
              <select aria-label="level" className="pill-select" value={profile.level} onChange={(e) => setProfile({ ...profile, level: e.target.value })}>
                {LEVELS.map((l) => <option key={l} value={l}>{t.levels[l]}</option>)}
              </select>
              , {t.interested}{" "}
              <select aria-label="field" className="pill-select" value={profile.field} onChange={(e) => setProfile({ ...profile, field: e.target.value })}>
                {FIELDS.map((f) => <option key={f} value={f}>{t.fields[f]}</option>)}
              </select>
              .
            </p>
            <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer select-none items-center gap-3 text-sm text-muted">
                <button
                  role="switch" aria-checked={onlyMine} onClick={() => setOnlyMine(!onlyMine)}
                  className={`relative h-6 w-11 rounded-full transition ${onlyMine ? "bg-accent" : "bg-surface-2"}`}
                >
                  <span className={`absolute top-0.5 size-5 rounded-full bg-bg shadow transition-all ${onlyMine ? "left-[22px]" : "left-0.5 bg-muted"}`} />
                </button>
                {t.onlyMine}
              </label>
              <div className="flex gap-6 text-sm">
                <Stat n={countries} label={t.stats.countries} />
                <Stat n={soon} label={t.stats.soon} hot />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Filters */}
      <section className="sticky top-16 z-30 border-y border-line/60 bg-bg/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center">
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-1 lg:px-0">
            {(["all", ...TYPES] as const).filter((k) => k === "all" || counts[k]).map((k) => {
              const active = type === k;
              const c = k === "all" ? "#f5f5f7" : TYPE_COLOR[k];
              return (
                <button
                  key={k} onClick={() => setType(k)}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${active ? "border-transparent text-bg" : "border-line text-muted hover:border-line-2 hover:text-text"}`}
                  style={active ? { background: c } : undefined}
                >
                  {t.types[k]}
                  <span className={`text-xs tabular-nums ${active ? "opacity-70" : "text-faint"}`}>{counts[k] ?? 0}</span>
                </button>
              );
            })}
          </div>
          <div className="relative lg:w-80">
            <svg className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-faint" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input
              value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search}
              className="w-full rounded-full border border-line bg-surface py-2 pl-10 pr-4 text-sm outline-none transition placeholder:text-faint focus:border-accent"
            />
          </div>
        </div>
      </section>

      {/* Results */}
      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
        <p className="mb-5 text-sm text-muted">{t.found(shown.length)}</p>
        {shown.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map(({ o, e }, i) => <Card key={o.id} o={o} e={e} i={i} />)}
          </div>
        ) : (
          <div className="rounded-3xl border border-dashed border-line-2 p-16 text-center text-muted">{t.empty}</div>
        )}
      </section>
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6">
        <Subscribe variant="digest" />
      </section>
    </main>
  );
}

function Stat({ n, label, hot = false }: { n: number; label: string; hot?: boolean }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className={`text-lg font-semibold tabular-nums ${hot && n ? "text-bad" : "text-text"}`}>{n}</span>
      <span className="text-muted">{label}</span>
    </span>
  );
}
