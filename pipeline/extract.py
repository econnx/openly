"""LLM step: raw candidate text -> structured opportunity card (Ollama locally, Gemini in the cloud)."""
import json
import os
import re
import time
from datetime import date
from functools import cache

import httpx

# OPENLY_LLM=ollama (local Mac) or gemini (GitHub Actions, needs GEMINI_API_KEY).
BACKEND = os.environ.get("OPENLY_LLM", "ollama")
OLLAMA = os.environ.get("OLLAMA_URL", "http://localhost:11434")
GEMINI = "https://generativelanguage.googleapis.com/v1beta"


class RateLimited(Exception):
    """Free-tier quota is over: stop this run, the rest is picked up next time."""

TYPES = ["scholarship", "exchange", "summer_school", "hackathon", "competition",
         "internship", "fellowship", "conference", "course", "volunteering", "grant"]
LEVELS = ["school", "bachelor", "master", "phd", "graduate"]
FIELDS = ["any", "stem", "it", "business", "economics", "social", "humanities",
          "arts", "law", "health", "environment", "media"]

PROMPT = """You extract opportunities for young people from a post into JSON.
Today is {today}. Answer ONLY with JSON, no markdown, no comments.

Include only open opportunities that a school student, university student or recent graduate (age ~14-30) can apply to: scholarship, exchange, summer school, hackathon, competition, internship, fellowship, youth conference, free course, volunteering, grant for individuals.
Leave out regular full-time jobs, news, results, guides/articles, grants only for organisations/NGOs/companies, events that already closed.
A post may describe one opportunity, several (a digest, max 8), or none.

Return {{"opportunities": [...]}} (empty list if none). Each item:
{{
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


@cache
def model():
    if os.environ.get("OPENLY_MODEL"):
        return os.environ["OPENLY_MODEL"]
    if BACKEND == "ollama":
        return "gemma4:12b-it-q8_0"
    # Google retires model versions often: pick the newest stable Flash available to this key.
    r = httpx.get(f"{GEMINI}/models", params={"pageSize": 1000}, timeout=30,
                  headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]})
    r.raise_for_status()
    names = [m["name"].removeprefix("models/") for m in r.json()["models"]
             if "generateContent" in m.get("supportedGenerationMethods", [])]
    flash = [n for n in names if re.fullmatch(r"gemini-[\d.]+-flash", n)]
    pick = max(flash, key=lambda n: [int(x) for x in re.findall(r"\d+", n)], default=None)
    if not pick:
        raise RuntimeError(f"no stable Flash model, available: {names}")
    print(f"Using {pick}")
    return pick


def _chat(prompt):
    if BACKEND == "gemini":
        return _chat_gemini(prompt)
    r = httpx.post(f"{OLLAMA}/api/chat", timeout=600, json={
        "model": model(), "stream": False, "think": False,
        "options": {"temperature": 0, "num_ctx": 8192},
        "messages": [{"role": "user", "content": prompt}],
    })
    r.raise_for_status()
    return r.json()["message"]["content"]


# Extraction needs no long reasoning; dropped automatically if a model rejects the option.
THINKING = {"thinkingConfig": {"thinkingLevel": "low"}}


def _chat_gemini(prompt):
    global THINKING
    for attempt in range(5):
        r = httpx.post(f"{GEMINI}/models/{model()}:generateContent", timeout=180,
                       headers={"x-goog-api-key": os.environ["GEMINI_API_KEY"]}, json={
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0, "responseMimeType": "application/json", **THINKING},
        })
        if r.status_code == 400 and THINKING and "think" in r.text.lower():
            THINKING = {}
            continue
        if r.status_code in (429, 500, 503):
            # Per-minute quota or "high demand": wait and retry. A daily quota won't clear and ends the run.
            if attempt == 4:
                if r.status_code == 429:
                    raise RateLimited(r.text[:300])
                raise RuntimeError(f"Gemini {r.status_code} after retries")
            time.sleep(30 * (attempt + 1))
            continue
        if r.status_code >= 400:
            # Body explains bad key / model errors; the key itself is in a header, not echoed.
            raise RuntimeError(f"Gemini {r.status_code}: {r.text[:300]}")
        time.sleep(float(os.environ.get("OPENLY_PAUSE", "6")))  # free tier: ~10 requests/min
        parts = r.json()["candidates"][0]["content"]["parts"]
        return "".join(p.get("text", "") for p in parts if not p.get("thought"))
    raise RuntimeError("Gemini: retries exhausted")


def _json(text):
    # Gemma 4 has no structured output in Ollama: take the outermost {...}.
    text = re.sub(r"```(json)?", "", text)
    start, end = text.find("{"), text.rfind("}")
    if start < 0 or end < 0:
        raise ValueError("no JSON in model output")
    return json.loads(text[start:end + 1])


def _cards(data):
    if isinstance(data, list):
        return data
    if "opportunities" in data:
        return data["opportunities"] or []
    return [data] if data.get("title") else []  # model ignored the wrapper


def extract(c):
    """Returns a list of cards (0..n) found in one post."""
    links = "\n".join(f"- {l['text']}: {l['url']}" for l in c.get("links", [])[:25]) or "(none)"
    prompt = PROMPT.format(
        today=date.today().isoformat(), types=TYPES, levels=LEVELS, fields=FIELDS,
        title=c["title"], published=c.get("published", ""), text=c["text"][:6000], links=links)
    try:
        return _cards(_json(_chat(prompt)))
    except (ValueError, json.JSONDecodeError):
        # One retry: models sometimes break JSON on long posts.
        return _cards(_json(_chat(prompt + "\nReturn strictly valid JSON.")))
