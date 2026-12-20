"""LLM step: raw candidate text -> structured opportunity card (local Ollama)."""
import json
import os
import re
import time
from datetime import date

import httpx

# OPENLY_LLM=ollama (local Mac) or github (GitHub Models from Actions, uses GITHUB_TOKEN).
BACKEND = os.environ.get("OPENLY_LLM", "ollama")
OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434")
MODEL = os.environ.get("OPENLY_MODEL", "gemma4:12b-it-q8_0" if BACKEND == "ollama" else "openai/gpt-4.1-mini")
GITHUB_MODELS = "https://models.github.ai/inference/chat/completions"


class RateLimited(Exception):
    """Free-tier quota is over: stop this run, the rest is picked up next time."""

TYPES = ["scholarship", "exchange", "summer_school", "hackathon", "competition",
         "internship", "fellowship", "conference", "course", "volunteering", "grant"]
LEVELS = ["school", "bachelor", "master", "phd", "graduate"]
FIELDS = ["any", "stem", "it", "business", "economics", "social", "humanities",
          "arts", "law", "health", "environment", "media"]

PROMPT = """You turn a post about an opportunity for young people into one JSON object.
Today is {today}. Read the post and answer ONLY with JSON, no markdown, no comments.

Schema:
{{
  "relevant": true if this is an open opportunity that a school student, university student or recent graduate (age ~14-30) can apply to (scholarship, exchange, summer school, hackathon, competition, internship, fellowship, youth conference, free course, volunteering, grant for individuals). false for regular full-time jobs, news, results, grants only for organisations/NGOs/companies, events that already closed,
  "type": one of {types},
  "title": short clear name of the programme (max 80 chars, no "Apply now", no year spam),
  "organizer": organisation running it,
  "summary_en": 2 sentences in plain English: what you get and who it is for,
  "summary_uk": the same 2 sentences in natural Ukrainian (українською),
  "host_countries": ISO-3166 alpha-2 codes where it takes place, or ["ONLINE"],
  "citizenship": who may apply by nationality. ["ALL"] if open worldwide. Otherwise ISO alpha-2 codes and/or groups: "EU" (EU citizens), "EEA", "EAP" (Eastern Partnership: AM AZ BY GE MD UA), "DEV" (developing countries), "AFRICA", "ASIA", "LATAM", "COMMONWEALTH". Use what the post says; if unclear use ["UNKNOWN"],
  "levels": subset of {levels} that can apply,
  "age_min": number or null, "age_max": number or null,
  "fields": subset of {fields},
  "funding": "full" (all main costs covered: tuition/travel/living), "partial" (some costs covered), "stipend" (participant is paid a salary/allowance, e.g. paid internship), "fee" (participant must pay a fee), "free" (costs nothing, no money given), or "prize" (competition/hackathon with prizes),
  "benefit_en": what the participant gets, very short, e.g. "Full tuition + €1,400/month" or "$120,000 prize pool",
  "benefit_uk": the same in Ukrainian,
  "deadline": application deadline as YYYY-MM-DD, or null if rolling/not stated,
  "start_date": YYYY-MM-DD or null,
  "language": main working language as ISO 639-1 code, e.g. "en",
  "apply_url": the OFFICIAL page of the programme picked from the links below (not the blog post itself). null if none of the links is official,
  "confidence": 0.0-1.0 how sure you are about deadline and eligibility
}}

Post title: {title}
Post published: {published}
Post text:
{text}

Links found in the post:
{links}
"""


def _chat(prompt):
    if BACKEND == "github":
        return _chat_github(prompt)
    r = httpx.post(f"{OLLAMA}/api/chat", timeout=600, json={
        "model": MODEL, "stream": False, "think": False,
        "options": {"temperature": 0, "num_ctx": 8192},
        "messages": [{"role": "user", "content": prompt}],
    })
    r.raise_for_status()
    return r.json()["message"]["content"]


def _chat_github(prompt):
    for attempt in range(3):
        r = httpx.post(GITHUB_MODELS, timeout=120, headers={
            "Authorization": f"Bearer {os.environ['GITHUB_TOKEN']}", "Content-Type": "application/json",
        }, json={
            "model": MODEL, "temperature": 0, "response_format": {"type": "json_object"},
            "messages": [{"role": "user", "content": prompt}],
        })
        if r.status_code == 429:
            wait = int(r.headers.get("retry-after", "60"))
            if wait > 120 or attempt == 2:
                raise RateLimited(r.text[:200])
            time.sleep(wait)
            continue
        r.raise_for_status()
        time.sleep(float(os.environ.get("OPENLY_PAUSE", "4.5")))  # free tier: ~15 requests/min
        return r.json()["choices"][0]["message"]["content"]
    raise RateLimited("retries exhausted")


def _json(text):
    # Gemma 4 has no structured output in Ollama: take the outermost {...}.
    text = re.sub(r"```(json)?", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ValueError("no JSON in model output")
    return json.loads(text[start:end + 1])


def extract(c):
    links = "\n".join(f"- {l['text']}: {l['url']}" for l in c.get("links", [])[:25]) or "(none)"
    prompt = PROMPT.format(
        today=date.today().isoformat(), types=TYPES, levels=LEVELS, fields=FIELDS,
        title=c["title"], published=c.get("published", ""), text=c["text"][:6000], links=links)
    try:
        return _json(_chat(prompt))
    except (ValueError, json.JSONDecodeError):
        # One retry: models sometimes break JSON on long posts.
        return _json(_chat(prompt + "\nReturn strictly valid JSON."))
