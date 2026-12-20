"use client";
import Link from "next/link";
import type { Opportunity, OppType } from "@/lib/types";
import { useI18n } from "@/lib/i18n";
import { countryName, daysLeft, flag, type Eligibility } from "@/lib/geo";
import { useMounted, useSaved } from "@/lib/prefs";

export const TYPE_COLOR: Record<OppType, string> = {
  scholarship: "#a78bfa", exchange: "#38bdf8", summer_school: "#fbbf24", hackathon: "#c6ff3d",
  competition: "#f472b6", internship: "#2dd4bf", fellowship: "#818cf8", conference: "#fb923c",
  course: "#22d3ee", volunteering: "#4ade80", grant: "#facc15",
};

export function TypeChip({ type }: { type: OppType }) {
  const { t } = useI18n();
  const c = TYPE_COLOR[type] ?? "#999";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider"
      style={{ color: c, background: `color-mix(in srgb, ${c} 12%, transparent)` }}
    >
      <span className="size-1.5 rounded-full" style={{ background: c }} />
      {t.type1[type] ?? type}
    </span>
  );
}

export function Countdown({ deadline, big = false }: { deadline?: string | null; big?: boolean }) {
  const { t } = useI18n();
  const mounted = useMounted();
  const d = mounted ? daysLeft(deadline) : null;
  if (!deadline) return <span className="text-sm text-muted">{t.rolling}</span>;
  const urgent = d !== null && d <= 7;
  const color = d === null ? "text-muted" : urgent ? "text-bad" : d <= 21 ? "text-warn" : "text-text";
  return (
    <span className={`flex items-baseline gap-1.5 ${color}`}>
      {urgent && <span className="relative mr-0.5 flex size-2 self-center"><span className="absolute inset-0 animate-ping rounded-full bg-bad/70" /><span className="relative size-2 rounded-full bg-bad" /></span>}
      <span className={`${big ? "text-3xl" : "text-lg"} font-semibold tabular-nums tracking-tight`}>{d === null ? "…" : t.days(d)}</span>
      {d !== null && d > 0 && <span className="text-xs text-muted">{t.left}</span>}
    </span>
  );
}

export function EligibilityBadge({ e }: { e: Eligibility }) {
  const { t } = useI18n();
  const map = {
    yes: ["text-ok", "bg-ok/10", "✓", t.eligible],
    maybe: ["text-warn", "bg-warn/10", "?", t.maybe],
    no: ["text-bad", "bg-bad/10", "×", t.notEligible],
  } as const;
  const [fg, bg, icon, label] = map[e];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ${fg} ${bg}`}>
      <span className="font-bold">{icon}</span>{label}
    </span>
  );
}

export function SaveButton({ id, className = "" }: { id: string; className?: string }) {
  const { has, toggle } = useSaved();
  const { t } = useI18n();
  const on = has(id);
  return (
    <button
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(id); }}
      aria-label={on ? t.saved : t.save}
      title={on ? t.saved : t.save}
      className={`grid size-9 place-items-center rounded-full border transition active:scale-90 ${on ? "border-accent bg-accent text-accent-ink" : "border-line text-muted hover:border-line-2 hover:text-text"} ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-4" fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2">
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 5.3 3 1.7-1.8 3.2-3 5.3-3 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
      </svg>
    </button>
  );
}

export default function Card({ o, e, i = 0 }: { o: Opportunity; e: Eligibility; i?: number }) {
  const { lang } = useI18n();
  const benefit = lang === "uk" ? o.benefit_uk : o.benefit_en;
  const where = o.host_countries.slice(0, 3);
  return (
    <Link
      href={`/o/${o.id}/`}
      className="card fade-up group flex flex-col gap-4 rounded-3xl p-5"
      style={{ "--tc": TYPE_COLOR[o.type], animationDelay: `${Math.min(i, 12) * 40}ms` } as React.CSSProperties}
      onMouseMove={(ev) => {
        const r = ev.currentTarget.getBoundingClientRect();
        ev.currentTarget.style.setProperty("--mx", `${ev.clientX - r.left}px`);
        ev.currentTarget.style.setProperty("--my", `${ev.clientY - r.top}px`);
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <TypeChip type={o.type} />
        <SaveButton id={o.id} className="-mr-1 -mt-1" />
      </div>

      <div className="flex flex-col gap-2">
        <h3 className="text-[17px] font-semibold leading-snug tracking-[-0.01em] text-balance">{o.title}</h3>
        {o.organizer && <p className="text-sm text-muted">{o.organizer}</p>}
      </div>

      {benefit && (
        <p className="rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm font-medium leading-snug">
          <span className="mr-1.5" aria-hidden>✦</span>{benefit}
        </p>
      )}

      <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <Countdown deadline={o.deadline} />
          <span className="flex items-center gap-1 text-sm text-muted" title={where.map((c) => countryName(c, lang)).join(", ")}>
            {where.map((c) => <span key={c} className="text-base">{flag(c)}</span>)}
            <span className="ml-1 max-w-28 truncate">{countryName(where[0] ?? "ONLINE", lang)}</span>
          </span>
        </div>
        <EligibilityBadge e={e} />
      </div>
    </Link>
  );
}
