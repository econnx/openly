"use client";
import type { Profile } from "./prefs";

// Google Apps Script web app (apps-script/Code.gs). Empty = reminders are hidden.
export const REMINDERS_URL = process.env.NEXT_PUBLIC_REMINDERS_URL ?? "";

export interface Subscription { email: string; token: string }

export function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  // "t" prefix keeps Google Sheets from reading it as a number.
  return "t" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

// Apps Script can't answer CORS preflights: send text/plain with no-cors (fire-and-forget).
export async function post(action: "subscribe" | "sync", sub: Subscription, profile: Profile, saved: string[], lang: string) {
  if (!REMINDERS_URL) return;
  await fetch(REMINDERS_URL, {
    method: "POST", mode: "no-cors", headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ action, ...sub, ...profile, saved, lang }),
  });
}
