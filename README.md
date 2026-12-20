# Openly

**Scholarships, exchanges, summer schools, hackathons and internships — only the ones you can actually apply to.**

Openly collects opportunities for school and university students from open sources across Ukraine, Europe and the US every two days, turns each post into a clean card with a local AI model, and shows them filtered by your citizenship, study level and interests.

## How it works

```
sources.yaml → collect → dedupe → AI extract (Ollama) → validate → data/opportunities.json → static site
```

- `pipeline/` — Python collector. RSS feeds + Devpost API → structured cards (type, eligibility by citizenship, level, deadline, funding, official link, summary in EN/UK). Unsure cards go to a review queue.
- `web/` — Next.js static site (UA/EN) on GitHub Pages.
- `.github/workflows/update.yml` — every 2 days collects with Gemini (repo secret `GEMINI_API_KEY`), commits `data/` and redeploys the site. Locally the pipeline uses Ollama (`OPENLY_LLM=ollama`, default).

## Run locally

```bash
python3.12 -m venv .venv && .venv/bin/pip install -r pipeline/requirements.txt
ollama pull gemma4:12b-it-q8_0
.venv/bin/python -m pipeline.run            # collect
.venv/bin/python -m pipeline.review         # check the review queue
cd web && npm install && npm run dev        # site on localhost:3000
```

Always check the rules on the official website before applying.
