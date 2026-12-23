"""One canonical JSON per episode. Compile the sense index from those documents."""

import json
import os
import re
import tempfile
import unicodedata
from pathlib import Path
from urllib.parse import urlsplit

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
SCHEMA = json.loads((ROOT / "schema/episode.json").read_text())
VALIDATOR = Draft202012Validator(SCHEMA)
LEXICAL = {"vocabulary", "idiom", "phrasal-verb", "expression", "collocation"}


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def series_list():
    return read(DATA / "series.json")


def identity(series, season, episode):
    catalog = next((s for s in series_list() if s["id"] == series), None)
    if (
        not catalog
        or not 1 <= season <= len(catalog["seasons"])
        or not 1 <= episode <= catalog["seasons"][season - 1]
    ):
        raise ValueError("Unknown series, season or episode")
    return f"{series}-s{season:02d}e{episode:02d}"


def key(item):
    def norm(value):
        return " ".join(unicodedata.normalize("NFKC", value).casefold().split())

    return "|".join(norm(item[k]) for k in ("kind", "lemma", "pos", "sense"))


def require(ok, message):
    if not ok:
        raise ValueError(message)


def validate(doc):
    VALIDATOR.validate(doc)
    eid = identity(doc["series"], doc["season"], doc["episode"])
    require(doc["title"].strip(), "Missing episode title")
    sources = {s["id"]: s for s in doc["sources"]}
    require(len(sources) == len(doc["sources"]), "Duplicate source ID")
    for s in sources.values():
        u = urlsplit(s["url"])
        require(
            s["id"]
            and s["title"]
            and u.scheme == "https"
            and u.hostname
            and not u.username
            and not u.password,
            "Invalid source",
        )

    def checked(ids, kind=None):
        return any(
            sources[k]["status"] == "checked"
            and (not kind or sources[k]["kind"] == kind)
            for k in ids
        )

    if "caption_index" in doc:
        source = doc["caption_index"]["source"]
        require(
            source in sources and checked([source], "episode"),
            "Unknown caption index source",
        )

    overview = doc["overview"]
    require(set(overview["sources"]) <= sources.keys(), "Unknown overview source")
    if overview["status"] == "verified":
        require(
            checked(overview["sources"], "episode")
            and all(
                overview[k].strip() for k in ("ko", "en", "situation", "characters")
            ),
            "Overview lacks episode evidence",
        )
    else:
        require(any(doc["limitations"]), "Explain missing overview evidence")
    seen = set()
    quote_total = 0
    for i in doc["items"]:
        figure = i.get("figure")
        if figure:
            require(
                all(
                    figure[k].strip()
                    for k in ("title", "caption", "question", "answer")
                ),
                "Incomplete figure or exercise",
            )
            require(
                2 <= len(figure["panels"]) <= 6
                and all(
                    all(panel[k].strip() for k in ("label", "value", "detail"))
                    for panel in figure["panels"]
                ),
                "Incomplete figure labels",
            )
            image = figure["image"]
            if image or figure["layout"] == "scene":
                require(
                    re.fullmatch(r"[a-z0-9][a-z0-9_-]*\.(webp|png|jpg)", image)
                    and (ROOT / "site" / image).is_file(),
                    "Unknown illustration asset",
                )
        ids = i["sources"]
        require(set(ids) <= sources.keys(), "Unknown item source")
        require(
            all(
                i[k].strip()
                for k in ("lemma", "sense", "meaning_en", "meaning_ko", "context")
            ),
            "Incomplete learning item",
        )
        require(
            1 <= i["priority"] <= 100 and key(i) not in seen,
            "Duplicate sense or invalid priority",
        )
        seen.add(key(i))
        caption = i.get("caption")
        if caption:
            require(
                i["attestation"] == "episode"
                and caption["source"] in ids
                and checked([caption["source"]], "episode"),
                "Caption locator needs a checked episode source",
            )
        if i["kind"] == "vocabulary":
            require(
                i["ipa"]
                and i["pos"]
                and i["register"]
                and i["examples"]
                and checked(ids, "dictionary"),
                "Vocabulary needs dictionary evidence, POS and IPA",
            )
        if (
            i["attestation"] in ("episode", "synopsis", "series")
            or i["audio_basis"] == "actor-verified"
        ):
            require(
                i["evidence"].strip() and checked(ids, "episode"),
                "Missing episode locator",
            )
        if i["kind"] == "pronunciation":
            require(
                i["ipa"] and i["audio_text"] and i["audio_basis"] != "none",
                "Missing pronunciation analysis",
            )
        require(
            all(n["title"].strip() and n["body"].strip() for n in i["notes"]),
            "Empty study note",
        )
        for e in i["examples"]:
            require(e["en"].strip() and e["ko"].strip(), "Empty example")
            if e["kind"] == "original":
                require(
                    not e["source"] and not e["locator"],
                    "Original example cannot cite a quotation",
                )
            else:
                require(
                    e["source"] in ids
                    and checked([e["source"]], e["kind"])
                    and e["locator"].strip(),
                    "Untraceable quotation",
                )
                require(len(e["en"].split()) <= 18, "Excerpt too long")
                quote_total += len(e["en"].split())
    # During research, editors inventory hard terms before choosing examples.
    # A related word in a note, or an occurrence with weaker evidence, does not cover it.
    covered = {
        (source, i["attestation"], i["lemma"].strip().casefold())
        for i in doc["items"]
        for source in i["sources"]
    }
    for group in doc.get("lexical_review", []):
        source = group["source"]
        require(
            source in sources and checked([source], "episode"),
            "Invalid lexical review source",
        )
        for lemma in group["lemmas"]:
            require(
                (source, group["scope"], lemma.strip().casefold()) in covered,
                f"Uncovered research term: {lemma} ({source}, {group['scope']})",
            )
    require(quote_total <= 55, "Excerpt budget exceeded")
    for q in doc["quiz"]:
        require(
            2 <= len(q["choices"]) == len(set(q["choices"]))
            and 0 <= q["answer"] < len(q["choices"]),
            "Invalid quiz answers",
        )
        require(
            q["prompt"]
            and q["explanation"]
            and (q["kind"] != "listening" or q["audio"]),
            "Incomplete quiz",
        )
    require(doc["items"] and doc["quiz"], "Empty lesson")
    require(
        {q["kind"] for q in doc["quiz"]}
        == {"vocabulary", "cloze", "nuance", "choice", "reorder", "listening"},
        "Lesson requires all six quiz types",
    )
    return eid


def validate_coverage(doc):
    """Editorial minimums for newly imported or generated full-length lessons."""
    items = doc["items"]
    vocab = [i for i in items if i["kind"] == "vocabulary"]
    culture = [i for i in items if i["kind"] == "culture"]
    scenes = [
        i
        for i in items
        if i["kind"] == "scene" and i["attestation"] in ("synopsis", "episode")
    ]
    require(
        len({i["lemma"].strip().casefold() for i in vocab}) >= 40,
        "Expand vocabulary to 40 distinct headwords",
    )
    require(doc.get("lexical_review"), "Record the lexical review for this lesson")
    for i in items:
        if i["kind"] in LEXICAL:
            require(
                i.get("difficulty") and i.get("importance"),
                f"Assess difficulty and learning importance for {i['lemma']}",
            )
        require(i["notes"], f"Add an explanatory note for {i['lemma']}")
        if i["kind"] not in {"culture", "scene"}:
            require(i["examples"], f"Add a translated example for {i['lemma']}")
    require(
        sum(
            len(i["notes"]) >= 2
            and any(
                s["status"] == "checked" and s["id"] in i["sources"]
                for s in doc["sources"]
            )
            for i in culture
        )
        >= 4,
        "Develop four sourced background studies",
    )
    require(len(scenes) >= 3, "Research three verifiable scene contexts")
    require(
        sum(bool(i.get("figure")) for i in culture) >= 2,
        "Add two visual background exercises",
    )
    for label, kinds, minimum in (
        ("expressions", {"idiom", "expression", "phrasal-verb", "collocation"}, 5),
        ("pragmatics", {"pragmatics"}, 3),
        ("humor", {"humor"}, 2),
        ("word formation", {"prefix", "suffix", "root", "morphology"}, 3),
        ("pronunciation", {"pronunciation"}, 5),
        ("grammar", {"grammar"}, 3),
        ("speaking", {"speaking"}, 3),
    ):
        require(
            sum(i["kind"] in kinds and bool(i["notes"]) for i in items) >= minimum,
            f"Develop {minimum} {label} entries with explanatory notes",
        )
    require(
        len({q["prompt"].strip() for q in doc["quiz"]}) >= 10,
        "Add ten distinct retrieval questions",
    )


def compile_library(candidate=None):
    episodes, index = {}, {}
    paths = sorted((DATA / "episodes").glob("*.json"))
    for path in paths:
        doc = read(path)
        eid = validate(doc)
        require(eid == path.stem, "Episode filename mismatch")
        episodes[eid] = doc
    if candidate:
        episodes[validate(candidate)] = candidate
    for eid, d in sorted(episodes.items()):
        reviewed_terms = {
            (row["source"], row["scope"], lemma.strip().casefold())
            for row in d.get("lexical_review", [])
            for lemma in row["lemmas"]
        }
        d["items"].sort(key=lambda i: i["priority"])
        for i in d["items"]:
            k = key(i)
            i["key"] = k
            index.setdefault(k, []).append(
                {
                    "episode": eid,
                    "context": i["context"],
                    "sources": i["sources"],
                    "attestation": i["attestation"],
                    "evidence": i["evidence"],
                    "lexical_target": any(
                        (source, i["attestation"], i["lemma"].strip().casefold())
                        in reviewed_terms
                        for source in i["sources"]
                    ),
                }
            )
    library = {"series": series_list(), "episodes": episodes, "index": index}
    inventories = [
        d["caption_index"] for d in episodes.values() if "caption_index" in d
    ]
    if inventories:
        words = read(DATA / "caption-words.json")
        fields = SCHEMA["properties"]["items"]["items"]["properties"]
        for base, entry in words["entries"].items():
            for field in ("difficulty", "importance"):
                require(
                    entry.get(field) in fields[field]["enum"],
                    f"Invalid caption {field}: {base}",
                )
        for inventory in inventories:
            bases = set()
            for form in inventory["counts"]:
                spelling = words["forms"].get(form, {})
                base = spelling.get("base")
                entry = words["entries"].get(base, {})
                require(
                    spelling.get("ipa")
                    and entry.get("ko")
                    and entry.get("ipa")
                    and entry.get("label"),
                    f"Missing spelling, pronunciation or gloss: {form}",
                )
                bases.add(base)
            require(
                set(inventory.get("glosses", {})) <= bases,
                "Gloss override has no occurrence",
            )
        library["caption_words"] = words
    return library


def atomic_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(
        mode="w", dir=path.parent, delete=False, encoding="utf-8"
    ) as f:
        temp = Path(f.name)
        try:
            json.dump(value, f, ensure_ascii=False, indent=2, allow_nan=False)
            f.write("\n")
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            temp.unlink(missing_ok=True)
            raise
    try:
        os.replace(temp, path)
    finally:
        temp.unlink(missing_ok=True)
