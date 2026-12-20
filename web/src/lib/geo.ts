import type { Opportunity } from "./types";

export const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];
const GROUPS: Record<string, string[]> = {
  EU,
  EEA: [...EU, "IS", "LI", "NO"],
  EAP: ["AM", "AZ", "GE", "MD", "UA"],
};
// Groups we can't resolve per country: show as "check the rules".
const VAGUE = new Set(["DEV", "COMMONWEALTH", "UNKNOWN"]);

// Citizenships offered in the "I am" picker, Ukraine first.
export const CITIZENSHIPS = ["UA", ...EU, "GB", "NO", "CH", "MD", "GE", "AM", "AZ", "RS", "BA", "ME",
  "MK", "AL", "TR", "US", "CA"];

export type Eligibility = "yes" | "maybe" | "no";

export function eligibility(o: Opportunity, citizen: string): Eligibility {
  const list = o.citizenship ?? ["UNKNOWN"];
  if (list.includes("ALL") || list.includes(citizen)) return "yes";
  if (list.some((g) => GROUPS[g]?.includes(citizen))) return "yes";
  if (list.some((g) => VAGUE.has(g))) return "maybe";
  return "no";
}

export function flag(code: string) {
  if (code === "ONLINE") return "🌐";
  if (!/^[A-Z]{2}$/.test(code)) return "🏳️";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1a5 + c.charCodeAt(0)));
}

const names: Record<string, Intl.DisplayNames> = {};
export function countryName(code: string, lang: string) {
  if (code === "ONLINE") return lang === "uk" ? "Онлайн" : "Online";
  try {
    names[lang] ??= new Intl.DisplayNames([lang], { type: "region" });
    return names[lang].of(code) ?? code;
  } catch {
    return code;
  }
}

export function daysLeft(deadline?: string | null) {
  if (!deadline) return null;
  const end = new Date(deadline + "T23:59:59");
  return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
}
