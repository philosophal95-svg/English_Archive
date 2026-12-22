"""Match study entries to timed English captions without publishing caption text."""

import re
from collections import Counter, defaultdict
from html import unescape

from .library import LEXICAL, require

TIMING = re.compile(r"^(?:(\d+):)?([0-5]\d):([0-5]\d)[.,]\d{3}\s+-->")
TOKEN = re.compile(r"[^\W_]+(?:'[^\W_]+)*", re.UNICODE)


# Keep lexical compounds, contractions and initialisms as learners encounter them.
# Numbers and the suffix in numeric ordinals (e.g. 34th) are not word entries.
WORD_FORM = re.compile(
    r"(?:[0-9]+(?:st|nd|rd|th)\b)|[a-z]&[a-z]+(?:'[a-z]+)?|(?:[a-z]\.){2,}|(?<!\w)'(?:em|cause|til)\b|[a-z]+(?:['-][a-z]+)*",
    re.I,
)


def word_forms(text):
    return [
        w.lower().rstrip(".")
        for w in WORD_FORM.findall(text.replace("’", "'"))
        if not w[0].isdigit()
    ]


def tokens(text):
    return TOKEN.findall(text.casefold().replace("’", "'"))


def read_cues(stream):
    cues = []
    frequencies = Counter()
    active = None
    for line in stream:
        line = line.strip().lstrip("\ufeff")
        match = TIMING.match(line)
        if match:
            h, m, s = match.groups()
            active = []
            cues.append((f"{int(h or 0):02d}:{m}:{s}", active))
        elif not line:
            active = None
        elif active is not None:
            plain = unescape(re.sub(r"<[^>]*>", "", line))
            active.extend(tokens(plain))
            frequencies.update(word_forms(plain))
    require(cues, "No timed subtitle cues found")
    return cues, frequencies


def count_form(item, source):
    """Use the attested spelling when available, never the prose locator."""
    if (item.get("caption") or {}).get("source") == source:
        return item["evidence"]
    return item["lemma"]


def phrase_counts(doc, source, cues):
    """Count only the short forms already in the lesson. Keep no cue text."""
    words = [word for _, cue in cues for word in cue]
    starts = defaultdict(list)
    for j, word in enumerate(words):
        starts[word].append(j)
    counts = {}
    for item in doc["items"]:
        if item.get("kind") not in LEXICAL and not (
            item.get("kind") == "culture" and item.get("difficulty")
        ):
            continue
        form = count_form(item, source)
        phrase = tokens(form)
        if len(phrase) < 2 or len(word_forms(form)) == 1:
            continue
        counts[form] = sum(
            words[j : j + len(phrase)] == phrase for j in starts[phrase[0]]
        )
    return counts


def audit(doc, source, stream, candidates=False, update_phrases=False):
    require(
        any(s["id"] == source and s["kind"] == "episode" for s in doc["sources"]),
        "Unknown episode source",
    )
    cues, frequencies = read_cues(stream)
    inventory = doc.get("caption_index", {})
    if update_phrases:
        require(inventory.get("source") == source, "Use the caption index source")
    if inventory.get("source") == source:
        require(
            frequencies == inventory["counts"],
            "Full caption inventory has missing or incorrect form counts",
        )
        if "phrases" in inventory or update_phrases:
            counts = phrase_counts(doc, source, cues)
            if not update_phrases:
                require(counts == inventory["phrases"], "Incorrect phrase counts")
    starts = defaultdict(list)
    for j, (time, _) in enumerate(cues):
        starts[time].append(j)

    reviewed = [
        i for i in doc["items"] if (i.get("caption") or {}).get("source") == source
    ]
    require(reviewed, "No learning items have a caption locator for this source")
    for item in reviewed:
        time = item["caption"]["start"]
        expected = tokens(item["evidence"])
        matched = False
        for j in starts[time]:
            first = cues[j][1]
            nearby = first + (cues[j + 1][1] if j + 1 < len(cues) else [])
            if expected and any(
                nearby[k : k + len(expected)] == expected for k in range(len(first))
            ):
                matched = True
                break
        require(matched, f"{item['lemma']}: surface form did not match cue at {time}")
    print(f"Matched {len(reviewed)} entries across {len(cues)} caption cues.")
    if update_phrases:
        inventory["phrases"] = counts
    if candidates:
        covered = set()
        for i in doc["items"]:
            if i["attestation"] == "episode":
                covered.update(tokens(i["lemma"]))
                covered.update(tokens(i["evidence"]))
        remaining = Counter(
            word for _, cue in cues for word in cue if word not in covered
        )
        for word, count in sorted(remaining.items(), key=lambda p: (p[1], p[0])):
            print(f"{word}\t{count}")
