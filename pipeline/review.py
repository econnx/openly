"""Review queue: cards the pipeline wasn't sure about.

  .venv/bin/python -m pipeline.review                 # list the queue
  .venv/bin/python -m pipeline.review show <id>       # full card
  .venv/bin/python -m pipeline.review ok <id> [...]   # publish
  .venv/bin/python -m pipeline.review no <id> [...]   # drop
  .venv/bin/python -m pipeline.review set <id> apply_url=https://… deadline=2027-02-01
  .venv/bin/python -m pipeline.review ok-unclear      # publish all whose only issue is eligibility
"""
import json
import sys

from .run import PUBLISHED, REVIEW, load, save


def main():
    args = sys.argv[1:]
    review = {o["id"]: o for o in load(REVIEW, [])}
    published = {o["id"]: o for o in load(PUBLISHED, [])}
    cmd = args[0] if args else "list"

    if cmd == "list":
        for o in review.values():
            print(f"{o['id']}\n    {o.get('deadline') or 'no deadline'} · {o['type']} · {'; '.join(o.get('problems', []))}")
        print(f"\n{len(review)} in queue")
    elif cmd == "show":
        print(json.dumps(review[args[1]], ensure_ascii=False, indent=1))
    elif cmd in ("ok", "no", "ok-unclear"):
        ids = [i for i, o in review.items() if o.get("problems") == ["eligibility unclear"]] if cmd == "ok-unclear" else args[1:]
        for i in ids:
            card = review.pop(i)
            if cmd != "no":
                card.pop("problems", None)
                published[i] = card
            print(("published " if cmd != "no" else "dropped ") + i)
    elif cmd == "set":
        card = review[args[1]]
        for kv in args[2:]:
            k, v = kv.split("=", 1)
            card[k] = v
            if k == "apply_url":
                card["problems"] = [p for p in card.get("problems", []) if p != "no official link"]
        print(json.dumps(card, ensure_ascii=False, indent=1))
    else:
        print(__doc__)
        return
    save(REVIEW, list(review.values()))
    save(PUBLISHED, sorted(published.values(), key=lambda o: o.get("deadline") or "9999"))


if __name__ == "__main__":
    main()
