"""Enrich the published library offline. Never estimate a phrase from its parts."""

from collections import defaultdict
from functools import lru_cache

from wordfreq import tokenize, zipf_frequency

from .captions import count_form, word_forms
from .library import LEXICAL


@lru_cache(maxsize=None)
def english_zipf(lemma):
    if len(tokenize(lemma, "en")) == 1:
        return zipf_frequency(lemma, "en") or None
    return None


def add_metrics(library):
    catalog = library.get("caption_words", {})
    forms = catalog.get("forms", {})
    for word in catalog.get("entries", {}).values():
        word["zipf"] = english_zipf(word["label"])

    for doc in library["episodes"].values():
        inventory = doc.get("caption_index")
        groups = defaultdict(dict)
        if inventory:
            for form, count in inventory["counts"].items():
                groups[forms[form]["base"]][form] = count
        for item in doc["items"]:
            if item["kind"] not in LEXICAL and not (
                item["kind"] == "culture" and item.get("difficulty")
            ):
                continue
            item["zipf"] = english_zipf(item["lemma"])
            if not inventory:
                continue
            surface = count_form(item, inventory["source"])
            # A word can occur in a longer cue locator. Prefer its indexed
            # lemma and inflections, then an explicitly attested variant.
            for text in (item["lemma"], surface):
                spelling = word_forms(text)
                if len(spelling) != 1:
                    continue
                form = spelling[0]
                base = forms.get(form, {}).get("base", form)
                if base in groups:
                    item["counted"] = groups[base]
                    break
            else:
                phrases = inventory.get("phrases", {})
                if surface in phrases:
                    item["counted"] = {surface: phrases[surface]}
                elif len(word_forms(surface)) == 1:
                    item["counted"] = {surface: 0}
