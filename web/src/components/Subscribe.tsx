"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n";
import { useProfile, useSaved, useSubscription } from "@/lib/prefs";
import { newToken, post, REMINDERS_URL } from "@/lib/reminders";

/** "digest": weekly picks on the home page. "deadline": remind me about this one opportunity. */
export default function Subscribe({ variant, id }: { variant: "digest" | "deadline"; id?: string }) {
  const { t, lang } = useI18n();
  const [sub, setSub] = useSubscription();
  const [profile] = useProfile();
  const { ids, has, toggle } = useSaved();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  if (!REMINDERS_URL) return null;

  const s = t.sub;
  const already = !!sub;

  // Already subscribed: one tap saves the opportunity, ReminderSync sends it to the server.
  if (variant === "deadline" && already && id) {
    return (
      <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">{has(id) ? s.willRemind(sub!.email) : s.remindPrompt}</p>
        {!has(id) && (
          <button onClick={() => toggle(id)} className="shrink-0 rounded-full bg-text px-5 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90">
            🔔 {s.remindBtn}
          </button>
        )}
      </div>
    );
  }
  if (variant === "digest" && already) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setState("sending");
    const next = { email: email.trim().toLowerCase(), token: newToken() };
    const saved = id && !ids.includes(id) ? [...ids, id] : ids;
    if (id && !has(id)) toggle(id);
    try {
      await post("subscribe", next, profile, saved, lang);
      setSub(next);
      setState("sent");
    } catch {
      setState("idle");
    }
  };

  return (
    <div className={`relative overflow-hidden rounded-[28px] border border-line-2 bg-surface p-6 backdrop-blur-xl sm:p-8 ${variant === "digest" ? "shadow-[0_30px_80px_-40px_rgba(120,90,255,0.5)]" : ""}`}>
      {variant === "digest" && <div className="pointer-events-none absolute -right-20 -top-28 size-72 rounded-full bg-[#7c5cff]/25 blur-3xl" />}
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-xl">
          <h3 className="text-2xl font-semibold tracking-[-0.03em]">
            {variant === "digest" ? <>{s.digestA} <span className="font-serif font-medium italic text-accent">{s.digestB}</span></> : <>🔔 {s.deadlineTitle}</>}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted">{variant === "digest" ? s.digestSub : s.deadlineSub}</p>
        </div>
        {state === "sent" ? (
          <p className="rounded-2xl border border-ok/30 bg-ok/10 px-4 py-3 text-sm text-ok">✉️ {s.checkInbox}</p>
        ) : (
          <form onSubmit={submit} className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
            <input
              type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com"
              className="min-w-0 rounded-full border border-line-2 bg-bg/50 px-5 py-3 text-sm outline-none transition placeholder:text-faint focus:border-accent sm:w-64"
            />
            <button disabled={state === "sending"} className="rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-ink transition hover:brightness-110 disabled:opacity-60">
              {state === "sending" ? "…" : s.cta}
            </button>
          </form>
        )}
      </div>
      <p className="relative mt-4 text-xs text-faint">{s.privacy}</p>
    </div>
  );
}
