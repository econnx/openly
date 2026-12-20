import fs from "node:fs";
import path from "node:path";
import type { Opportunity } from "./types";

// The pipeline writes ../data/opportunities.json; the site is rebuilt after each run.
export function getOpportunities(): Opportunity[] {
  const file = path.join(process.cwd(), "..", "data", "opportunities.json");
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

export function getOpportunity(id: string) {
  return getOpportunities().find((o) => o.id === id);
}
