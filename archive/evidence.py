"""Check quotations against accessible publisher pages without persisting page bodies."""

from html.parser import HTMLParser
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import build_opener, HTTPRedirectHandler, Request
from urllib.robotparser import RobotFileParser

AGENT = "PersonalEnglishLearningArchive/1.0"
DOMAINS = [
    "tvmaze.com",
    "paramountplus.com",
    "cbs.com",
    "dictionary.cambridge.org",
    "oxfordlearnersdictionaries.com",
    "merriam-webster.com",
    "britannica.com",
    "loc.gov",
    "dol.gov",
    "nyc.gov",
    "investor.gov",
    "ecfr.gov",
    "irs.gov",
    "census.gov",
    "etymonline.com",
    "teachingenglish.org.uk",
]


def allowed(url):
    u = urlsplit(url)
    return (
        u.scheme == "https"
        and u.port in (443, None)
        and not u.username
        and not u.password
        and any(
            u.hostname == d or (u.hostname or "").endswith("." + d) for d in DOMAINS
        )
    )


class NoRedirect(HTTPRedirectHandler):
    # A redirect may point to a different access policy or destination.
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class VisibleText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip = max(0, self.skip - 1)

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def normalized(text):
    return " ".join(text.casefold().replace("’", "'").split())


def page_text(url):
    if not allowed(url):
        return ""
    opener = build_opener(NoRedirect())

    def get(target, limit):
        with opener.open(
            Request(target, headers={"User-Agent": AGENT}), timeout=10
        ) as response:
            body = response.read(limit + 1)
            if len(body) > limit:
                raise ValueError("Page exceeds verification limit")
            return body.decode(
                response.headers.get_content_charset() or "utf-8", errors="replace"
            )

    try:
        robots = RobotFileParser()
        try:
            robots.parse(
                get(
                    "https://" + urlsplit(url).netloc + "/robots.txt", 512_000
                ).splitlines()
            )
            if (
                not robots.can_fetch(AGENT, url)
                or robots.crawl_delay(AGENT)
                or robots.request_rate(AGENT)
            ):
                return ""
        except HTTPError as e:
            if e.code != 404:
                return ""
        parser = VisibleText()
        parser.feed(get(url, 2_500_000))
        return normalized(" ".join(parser.parts))
    except (OSError, ValueError, LookupError):
        return ""


def verify_text_evidence(doc):
    from .library import require

    by_id = {s["id"]: s for s in doc["sources"]}
    cache = {}

    def contains(source, text):
        u = source["url"]
        if u not in cache:
            cache[u] = page_text(u)
        return bool(text.strip()) and normalized(text) in cache[u]

    for item in doc["items"]:
        if item["attestation"] == "episode":
            require(
                any(
                    contains(by_id[k], item["evidence"])
                    for k in item["sources"]
                    if by_id[k]["kind"] == "episode"
                ),
                "Unable to match episode evidence to an accessible source",
            )
        for e in item["examples"]:
            if e["kind"] == "dictionary":
                require(
                    contains(by_id[e["source"]], e["en"]),
                    "Dictionary quotation did not match publisher text",
                )
