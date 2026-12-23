import copy
import json
from io import StringIO
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from archive import captions, library, research
from archive.__main__ import episode
from types import SimpleNamespace

# Synthetic unit-test inputs never enter the deployable data directory.
ENTRY = dict(
    kind="vocabulary",
    lemma="test",
    pos="noun",
    sense="assessment",
    priority=1,
    meaning_en="An assessment.",
    meaning_ko="시험",
    ipa="/tɛst/",
    register="Neutral",
    context="Synthetic test fixture",
    attestation="theme",
    evidence="",
    notes=[],
    examples=[
        dict(
            kind="dictionary",
            en="A short test.",
            ko="짧은 시험.",
            source="dict",
            locator="test · noun",
        )
    ],
    audio_text="test",
    audio_basis="general-us",
    sources=["dict"],
)
PILOT = dict(
    schema_version=1,
    series="2-broke-girls",
    season=1,
    episode=1,
    title="Fixture",
    overview=dict(
        en="", ko="", characters="", situation="", status="unverified", sources=[]
    ),
    limitations=["Test fixture only"],
    sources=[
        dict(
            id="dict",
            title="Fixture",
            url="https://example.org/test",
            locator="test",
            status="checked",
            kind="dictionary",
        )
    ],
    items=[ENTRY],
    quiz=[
        dict(
            kind=k,
            prompt="Fixture question",
            audio="test" if k == "listening" else "",
            choices=["a", "b"],
            answer=0,
            explanation="Fixture explanation",
        )
        for k in ["vocabulary", "cloze", "nuance", "choice", "reorder", "listening"]
    ],
)


class ArchiveTests(unittest.TestCase):
    def test_index_preserves_each_occurrence(self):
        other = copy.deepcopy(PILOT)
        other["episode"] = 2
        with tempfile.TemporaryDirectory() as base:
            data = Path(base)
            (data / "series.json").write_text(json.dumps(library.series_list()))
            library.atomic_json(data / "episodes/2-broke-girls-s01e01.json", PILOT)
            with patch.object(library, "DATA", data):
                lib = library.compile_library(other)
        key = library.key(other["items"][0])
        self.assertEqual(len(lib["index"][key]), 2)
        self.assertEqual(len(set(x["episode"] for x in lib["index"][key])), 2)

    def test_caption_counts_and_source_locators(self):
        timed = """WEBVTT

00:00:02.100 --> 00:00:03.500
She’s in.

00:00:03.500 --> 00:00:04.000
In a three-legged race on 34th Street.
"""
        _, counts = captions.read_cues(StringIO(timed))
        self.assertEqual(
            counts,
            {
                "she's": 1,
                "in": 2,
                "a": 1,
                "three-legged": 1,
                "race": 1,
                "on": 1,
                "street": 1,
            },
        )
        doc = {
            "sources": [{"id": "s", "kind": "episode"}],
            "items": [
                {
                    "lemma": "she is",
                    "evidence": "she's",
                    "caption": {"start": "00:00:02", "source": "s"},
                }
            ],
            "caption_index": {"source": "s", "counts": dict(counts)},
        }
        captions.audit(doc, "s", StringIO(timed))
        doc["items"][0]["caption"]["start"] = "00:00:03"
        with self.assertRaisesRegex(ValueError, "did not match"):
            captions.audit(doc, "s", StringIO(timed))
        del doc["caption_index"]["counts"]["three-legged"]
        with self.assertRaisesRegex(ValueError, "incorrect form counts"):
            captions.audit(doc, "s", StringIO(timed))

    def test_exact_phrases_across_cues_and_failed_recount(self):
        timed = """00:00:01.000 --> 00:00:02.000
Look

00:00:02.000 --> 00:00:04.000
up. Look up! Look down.
"""
        doc = {
            "sources": [{"id": "s", "kind": "episode"}],
            "items": [
                {
                    "kind": "phrasal-verb",
                    "lemma": "look something up",
                    "evidence": "look up",
                    "caption": {"source": "s", "start": "00:00:01"},
                },
                {"kind": "idiom", "lemma": "look sharp", "evidence": "lesson 2"},
            ],
            "caption_index": {
                "source": "s",
                "counts": {"look": 3, "up": 2, "down": 1},
            },
        }
        captions.audit(doc, "s", StringIO(timed), update_phrases=True)
        counts = doc["caption_index"]["phrases"]
        self.assertEqual(counts, {"look up": 2, "look sharp": 0})
        counts["look up"] = 3
        with self.assertRaisesRegex(ValueError, "Incorrect phrase"):
            captions.audit(doc, "s", StringIO(timed))
        doc["items"][0]["caption"]["start"] = "00:00:03"
        with self.assertRaisesRegex(ValueError, "did not match"):
            captions.audit(doc, "s", StringIO(timed), update_phrases=True)
        self.assertEqual(doc["caption_index"]["phrases"]["look up"], 3)

    def test_learner_metrics_distinguish_senses_and_sources(self):
        from archive.metrics import add_metrics

        lib = library.compile_library()
        add_metrics(lib)
        for episode in (1, 10, 11):
            items = lib["episodes"][f"2-broke-girls-s01e{episode:02}"]["items"]
            self.assertEqual(
                {i["difficulty"] for i in items if i.get("difficulty")},
                {"basic", "elementary", "intermediate", "upper", "advanced"},
            )
            self.assertEqual(
                {i["importance"] for i in items if i.get("importance")},
                {"essential", "practical", "polished", "scene",
                 "listening", "caution", "useful", "reference"},
            )
            for i in items:
                if i["kind"] in library.LEXICAL:
                    self.assertTrue(i["difficulty"])
                    self.assertTrue(i["importance"])
                    self.assertIn("counted", i)
            if episode == 1:
                phrase = next(i for i in items if i["lemma"] == "go with")
                self.assertIsNone(phrase["zipf"])
                self.assertEqual(phrase["counted"], {"go with": 4})
                self.assertEqual(
                    next(i for i in items if i["lemma"] == "freeze")["counted"],
                    {"froze": 1},
                )
            if episode == 10:
                spoons = [i for i in items if i["lemma"] == "spoon"]
                self.assertEqual({i["difficulty"] for i in spoons}, {"basic", "advanced"})
                self.assertEqual(spoons[0]["zipf"], spoons[1]["zipf"])
                self.assertGreater(spoons[0]["zipf"], 0)
            if episode == 11:
                uses = {i["lemma"]: i.get("importance") for i in items}
                self.assertEqual(uses["in light of"], "polished")
                self.assertEqual(uses["take a hike"], "caution")

    def test_attestation_requires_evidence(self):
        d = copy.deepcopy(PILOT)
        d["items"][0]["attestation"] = "episode"
        with self.assertRaisesRegex(ValueError, "locator"):
            library.validate(d)

    def test_actor_audio_requires_evidence(self):
        d = copy.deepcopy(PILOT)
        d["items"][0]["audio_basis"] = "actor-verified"
        with self.assertRaises(ValueError):
            library.validate(d)

    def test_malformed_examples_and_quiz(self):
        for mutate in (
            lambda d: d["items"][0]["examples"][0].update(source="bad"),
            lambda d: d["quiz"][0].update(answer=42),
            lambda d: d["items"].append(d["items"][0]),
            lambda d: d["sources"][0].update(url="javascript:alert(1)"),
        ):
            d = copy.deepcopy(PILOT)
            mutate(d)
            with self.assertRaises(ValueError):
                library.validate(d)

    def test_import_skip_force_and_rollback(self):
        with tempfile.TemporaryDirectory() as base:
            data = Path(base)
            (data / "series.json").write_text(json.dumps(library.series_list()))
            (data / "episodes").mkdir()
            args = SimpleNamespace(
                series=PILOT["series"], file=data / "input.json", force=False
            )
            published = library.read(
                library.DATA / "episodes/2-broke-girls-s01e01.json"
            )
            (data / "caption-words.json").write_bytes(
                (library.DATA / "caption-words.json").read_bytes()
            )
            library.atomic_json(args.file, published)
            with patch.object(library, "DATA", data), patch(
                "archive.__main__.DATA", data
            ):
                episode(args, 1, 1, [])
                dest = next((data / "episodes").glob("*"))
                before = dest.read_bytes()
                bad = copy.deepcopy(published)
                bad["sources"] = []
                library.atomic_json(args.file, bad)
                episode(args, 1, 1, [])
                args.force = True
                with self.assertRaises(ValueError):
                    episode(args, 1, 1, [])
                self.assertEqual(before, dest.read_bytes())
                library.atomic_json(args.file, PILOT)
                with self.assertRaisesRegex(ValueError, "40 distinct headwords"):
                    episode(args, 1, 1, [])
                self.assertEqual(before, dest.read_bytes())
                with self.assertRaises(ValueError):
                    episode(args, 1, 25, [])

    def test_visual_data_and_coverage(self):
        doc = library.read(library.DATA / "episodes/2-broke-girls-s01e01.json")
        library.validate(doc)
        library.validate_coverage(doc)
        figure = next(i["figure"] for i in doc["items"] if i.get("figure"))
        figure["image"] = "../private.png"
        with self.assertRaisesRegex(ValueError, "Unknown illustration asset"):
            library.validate(doc)

    def test_difficult_term_requires_its_own_source_and_scope(self):
        doc = library.read(library.DATA / "episodes/2-broke-girls-s01e11.json")
        term = next(
            i for i in doc["items"] if i["lemma"] == "stoop" and i["pos"] == "noun"
        )
        term["attestation"] = "theme"
        with self.assertRaisesRegex(ValueError, "Uncovered research term: stoop"):
            library.validate(doc)
        term["attestation"] = "episode"
        term["sources"].remove("snow")
        term["sources"].append("wiki11")
        with self.assertRaisesRegex(ValueError, "Uncovered research term: stoop"):
            library.validate(doc)

    def test_budget_preflight_stops_network(self):
        with patch.dict(
            os.environ, {"GITHUB_ACTIONS": "true", "OPENAI_API_KEY": "test"}
        ), patch.object(research, "fetch") as fetch:
            with self.assertRaisesRegex(ValueError, "Budget"):
                research.generate(PILOT["series"], 1, 1, 0.01, [])
            fetch.assert_not_called()

    def test_paid_flow_contract_with_fixtures(self):
        d = copy.deepcopy(PILOT)
        epurl = "https://www.tvmaze.com/episodes/1/example"
        du = "https://dictionary.cambridge.org/dictionary/english/tip"
        for s in d["sources"]:
            s["url"] = epurl if s["id"] == "tvmaze" else du

        def response(text, extra=()):
            return {
                "status": "completed",
                "usage": {"input_tokens": 15, "output_tokens": 20},
                "output": [
                    *extra,
                    {
                        "type": "message",
                        "content": [{"type": "output_text", "text": text}],
                    },
                ],
            }

        d["sources"].append(
            dict(
                id="syn",
                kind="episode",
                status="checked",
                url=epurl,
                title="Fixture synopsis",
                locator="Fixture",
            )
        )
        d["items"][0].update(
            attestation="synopsis", evidence="test", sources=["syn", "dict"]
        )
        d["sources"].append(
            dict(
                id="credits",
                kind="episode",
                status="checked",
                url=epurl,
                title="Other locator on the same page",
                locator="Credits",
            )
        )
        lookup = response(
            json.dumps(
                {
                    "notes": du + " A short test.",
                    "targets": [
                        {"source_url": epurl, "scope": "synopsis", "lemmas": ["test"]}
                    ],
                }
            ),
            [
                {
                    "type": "web_search_call",
                    "action": {"sources": [{"type": "url", "url": du}]},
                }
            ],
        )
        with patch(
            "archive.evidence.page_text", return_value="a short test."
        ), patch.dict(
            os.environ, {"GITHUB_ACTIONS": "true", "OPENAI_API_KEY": "test"}
        ), patch.object(
            research, "metadata", return_value={"url": epurl, "name": "Fixture"}
        ), patch.object(
            research, "fetch", side_effect=[lookup, response(json.dumps(d))]
        ) as fetch:
            usage = []
            doc = research.generate(d["series"], 1, 1, 1, usage)
            self.assertEqual(library.validate(doc), library.validate(PILOT))
            self.assertEqual(
                doc["lexical_review"],
                [{"source": "syn", "scope": "synopsis", "lemmas": ["test"]}],
            )
            self.assertEqual(len(usage), 2)
            self.assertTrue(fetch.call_args.args[1]["text"]["format"]["strict"])
