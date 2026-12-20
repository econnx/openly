"""Openly pipeline: collect -> extract -> validate -> publish to data/opportunities.json.

  .venv/bin/python -m pipeline.run              # full run
  .venv/bin/python -m pipeline.run --only devpost --limit 5
"""
import argparse
import hashlib
import json
import re
import time
from datetime import date, datetime, timezone
from pathlib import Path

from .collect import collect_all
from .extract import FIELDS, LEVELS, TYPES, RateLimited, extract

DATA = Path(__file__).resolve().parent.parent / "data"
PUBLISHED = DATA / "opportunities.json"
REVIEW = DATA / "review.json"
SEEN = DATA / "seen.json"
FUNDING = {"full", "partial", "stipend", "fee", "free", "prize"}


def load(path, default):
    return json.loads(path.read_text()) if path.exists() else default


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1))


def slugify(text):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s[:70].rstrip("-")


def norm_title(t):
    return re.sub(r"\b20\d\d\b|[^a-z0-9]", "", t.lower())


def validate(card, cand):
    """Clean the model output. Returns (card, problems)."""
    problems = []
    today = date.today().isoformat()
    card["type"] = card.get("type") if card.get("type") in TYPES else None
    card["levels"] = [l for l in card.get("levels") or [] if l in LEVELS]
    card["fields"] = [f for f in card.get("fields") or [] if f in FIELDS] or ["any"]
    card["funding"] = card.get("funding") if card.get("funding") in FUNDING else None
    card["citizenship"] = [c.upper() for c in card.get("citizenship") or ["UNKNOWN"]]
    card["host_countries"] = [c.upper() for c in card.get("host_countries") or []]
    for k in ("deadline", "start_date"):
        v = card.get(k)
        card[k] = v if isinstance(v, str) and re.fullmatch(r"\d{4}-\d\d-\d\d", v) else None

    if not card["type"]:
        problems.append("unknown type")
    if not card.get("title") or not card.get("summary_en") or not card.get("summary_uk"):
        problems.append("missing text")
    if card["deadline"] and card["deadline"] < today:
        problems.append("deadline passed")
    if card["deadline"] and card["deadline"] > f"{date.today().year + 2}-12-31":
        problems.append("deadline too far")
    # Unclear eligibility is fine: the site shows it as "check the rules".
    if not card.get("apply_url"):
        # No official link in the post: the site links to the source article instead.
        card["apply_url"] = cand["url"] if cand["source"] == "devpost" else None
    if (card.get("confidence") or 0) < 0.6:
        problems.append("low confidence")

    card.update({
        "id": slugify(card.get("title") or cand["title"]),
        "source": cand["source"], "source_name": cand["source_name"],
        "source_url": cand["url"], "image": cand.get("image"),
        "found_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    })
    return card, problems


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="source ids")
    ap.add_argument("--limit", type=int, default=0, help="max new candidates to extract")
    args = ap.parse_args()

    published = {o["id"]: o for o in load(PUBLISHED, [])}
    review = {o["id"]: o for o in load(REVIEW, [])}
    seen = load(SEEN, {})
    titles = {norm_title(o["title"]) for o in [*published.values(), *review.values()]}

    print("Collecting…")
    fresh = []
    for c in collect_all(args.only):
        key = hashlib.sha1(c["url"].encode()).hexdigest()[:16]
        if key in seen:
            continue
        fresh.append((key, c))
    print(f"{len(fresh)} new candidates")
    if args.limit:
        fresh = fresh[:args.limit]

    stats = {"published": 0, "review": 0, "skipped": 0, "error": 0}
    failed_in_row = 0
    for i, (key, c) in enumerate(fresh, 1):
        t0 = time.time()
        try:
            cards = extract(c)
        except RateLimited as e:
            print(f"Rate limit reached, stopping for now: {e}")
            break
        except Exception as e:
            print(f"[{i}/{len(fresh)}] ERROR {c['title'][:60]}: {e!r}")
            stats["error"] += 1
            failed_in_row += 1
            if failed_in_row >= 5:
                print("5 errors in a row: the model looks down, stopping.")
                break
            continue  # not marked seen -> retried next run
        failed_in_row = 0
        if not cards:
            seen[key] = "irrelevant"
            stats["skipped"] += 1
            print(f"[{i}/{len(fresh)}] skip   {c['title'][:70]}")
        outcomes = []
        for card in cards:
            card, problems = validate(card, c)
            if norm_title(card["title"]) in titles or "deadline passed" in problems:
                outcome = "duplicate" if norm_title(card["title"]) in titles else "expired"
                stats["skipped"] += 1
                print(f"[{i}/{len(fresh)}] {outcome:<7}{card['title'][:70]}")
            else:
                titles.add(norm_title(card["title"]))
                if problems:
                    card["problems"] = problems
                    review[card["id"]] = card
                    stats["review"] += 1
                else:
                    published[card["id"]] = card
                    stats["published"] += 1
                outcome = card["id"]
                print(f"[{i}/{len(fresh)}] {'REVIEW' if problems else 'OK':<7}{card['title'][:70]}"
                      f"  {'; '.join(problems)}  ({time.time() - t0:.0f}s)")
            outcomes.append(outcome)
        if cards:
            seen[key] = outcomes[0] if len(outcomes) == 1 else outcomes
        # Save as we go: a long run can be stopped any time.
        save(PUBLISHED, list(published.values()))
        save(REVIEW, list(review.values()))
        save(SEEN, seen)

    # Hide expired ones from the site.
    today = date.today().isoformat()
    live = [o for o in published.values() if not o.get("deadline") or o["deadline"] >= today]
    live.sort(key=lambda o: o.get("deadline") or "9999")
    save(PUBLISHED, live)
    print(f"\nDone: {stats}. Live on site: {len(live)}. Waiting for review: {len(review)}.")


if __name__ == "__main__":
    main()
