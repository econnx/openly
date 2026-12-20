"use client";
import { useEffect, useRef } from "react";
import { useI18n } from "@/lib/i18n";
import { useProfile, useSaved, useSubscription } from "@/lib/prefs";
import { post } from "@/lib/reminders";

// Keeps the reminder server in step with saved deadlines and profile after subscribing.
export default function ReminderSync() {
  const [sub] = useSubscription();
  const { ids } = useSaved();
  const [profile] = useProfile();
  const { lang } = useI18n();
  const last = useRef<string | null>(null);

  useEffect(() => {
    if (!sub) return;
    const state = JSON.stringify([ids, profile, lang]);
    if (last.current === null) { last.current = state; return; } // nothing changed yet on this page
    if (state === last.current) return;
    last.current = state;
    const t = setTimeout(() => post("sync", sub, profile, ids, lang), 800);
    return () => clearTimeout(t);
  }, [sub, ids, profile, lang]);
  return null;
}
