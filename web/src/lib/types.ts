export type OppType =
  | "scholarship" | "exchange" | "summer_school" | "hackathon" | "competition"
  | "internship" | "fellowship" | "conference" | "course" | "volunteering" | "grant";

export type Level = "school" | "bachelor" | "master" | "phd" | "graduate";
export type Funding = "full" | "partial" | "stipend" | "fee" | "free" | "prize";

export interface Opportunity {
  id: string;
  type: OppType;
  title: string;
  organizer?: string;
  summary_en: string;
  summary_uk: string;
  host_countries: string[];
  citizenship: string[];
  levels: Level[];
  age_min?: number | null;
  age_max?: number | null;
  fields: string[];
  funding?: Funding | null;
  benefit_en?: string;
  benefit_uk?: string;
  deadline?: string | null;
  start_date?: string | null;
  language?: string;
  apply_url?: string | null;
  source: string;
  source_name: string;
  source_url: string;
  image?: string | null;
  found_at: string;
}
