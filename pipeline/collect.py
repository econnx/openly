"""Collectors: turn each source into raw candidates {source, url, title, text, links}."""
import re
from datetime import datetime, timezone
from pathlib import Path

import feedparser
import httpx
import yaml
from bs4 import BeautifulSoup

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36 OpenlyBot/0.1"
SOURCES = Path(__file__).with_name("sources.yaml")

# Links inside aggregator posts that are never the official page.
NOISE = re.compile(
    r"(facebook|twitter|x\.com|linkedin|whatsapp|telegram|t\.me|instagram|pinterest|youtube"
    r"|wp-content|/tag/|/category/|/author/|mailto:|#)", re.I)


def client():
    return httpx.Client(headers={"User-Agent": UA}, timeout=30, follow_redirects=True)


def html_to_text(html):
    soup = BeautifulSoup(html, "lxml")
    for t in soup(["script", "style", "noscript"]):
        t.decompose()
    text = soup.get_text("\n", strip=True)
    links = []
    for a in soup.find_all("a", href=True):
        href = a["href"].strip()
        if href.startswith("http") and not NOISE.search(href):
            links.append({"text": a.get_text(" ", strip=True)[:80], "url": href})
    return text, links


def from_rss(src, http):
    feed = feedparser.parse(http.get(src["url"]).content)
    own = re.sub(r"^https?://(www\.)?", "", src["url"]).split("/")[0]
    for e in feed.entries:
        html = (e.get("content") or [{}])[0].get("value") or e.get("summary", "")
        text, links = html_to_text(html)
        links = [l for l in links if own not in l["url"]]
        yield {
            "source": src["id"], "source_name": src["name"],
            "url": e.link, "title": e.title, "text": text, "links": links,
            "published": e.get("published", ""),
        }


def from_devpost(src, http):
    for page in range(1, src.get("max_pages", 3) + 1):
        data = http.get(src["url"], params={"status[]": "open", "page": page}).json()
        for h in data["hackathons"]:
            if h.get("invite_only"):
                continue
            prize = re.sub(r"<[^>]+>", "", h.get("prize_amount") or "")
            text = (
                f"Hackathon: {h['title']}\nOrganizer: {h.get('organization_name')}\n"
                f"Location: {h['displayed_location']['location']}\n"
                f"Submission period: {h.get('submission_period_dates')}\n"
                f"Prizes: {prize}\nThemes: {', '.join(t['name'] for t in h.get('themes', []))}\n"
                f"Registrations: {h.get('registrations_count')}\n"
            )
            # Eligibility lives on the hackathon page, not in the API.
            try:
                page_text, _ = html_to_text(http.get(h["url"]).text)
                m = re.search(r"(Who can participate|Eligib)", page_text)
                if m:
                    text += "\n" + page_text[m.start():m.start() + 1500]
            except httpx.HTTPError:
                pass
            yield {
                "source": src["id"], "source_name": src["name"],
                "url": h["url"], "title": h["title"], "text": text,
                "links": [{"text": "Official page", "url": h["url"]}],
                "image": "https:" + h["thumbnail_url"] if h.get("thumbnail_url", "").startswith("//") else h.get("thumbnail_url"),
            }
        if page * data["meta"]["per_page"] >= data["meta"]["total_count"]:
            break


def from_telegram(src, http):
    """Public channel web preview t.me/s/<channel>: last ~20 posts."""
    max_age = src.get("max_age_days", 21)
    soup = BeautifulSoup(http.get(f"https://t.me/s/{src['channel']}").text, "lxml")
    for m in soup.select(".tgme_widget_message"):
        body, when = m.select_one(".tgme_widget_message_text"), m.select_one(".tgme_widget_message_date time[datetime]")
        if not body or not when:
            continue
        if (datetime.now(timezone.utc) - datetime.fromisoformat(when["datetime"])).days > max_age:
            continue
        text, links = html_to_text(str(body))
        text = re.sub(r"[\u200b-\u200f\ufeff]", "", text)
        title = next((line for line in text.split("\n") if re.search(r"\w{3}", line)), "")
        yield {
            "source": src["id"], "source_name": src["name"],
            "url": f"https://t.me/{m['data-post']}", "title": title[:120],
            "text": text, "links": [l for l in links if "t.me/" not in l["url"]],
            "published": when["datetime"],
        }


COLLECTORS = {"rss": from_rss, "devpost": from_devpost, "telegram": from_telegram}


def collect_all(only=None):
    sources = yaml.safe_load(SOURCES.read_text())
    with client() as http:
        for src in sources:
            if only and src["id"] not in only:
                continue
            try:
                items = list(COLLECTORS[src["kind"]](src, http))
                print(f"  {src['id']}: {len(items)} candidates")
                yield from items
            except Exception as e:  # one broken source must not stop the run
                print(f"  {src['id']}: FAILED {e!r}")
