import argparse
import copy
import fcntl
import json
import logging
import os
import shutil
import sys
import tempfile
from pathlib import Path

from .captions import audit, read_cues
from .library import (
    DATA,
    ROOT,
    atomic_json,
    compile_library,
    identity,
    read,
    require,
    series_list,
    validate,
    validate_coverage,
)
from .research import generate


def episode(args, season, number, report):
    eid = identity(args.series, season, number)
    path = DATA / "episodes" / (eid + ".json")
    if path.exists() and not args.force:
        validate(read(path))
        print(f"Already available: {eid}")
        return
    doc = (
        read(args.file)
        if getattr(args, "file", None)
        else generate(args.series, season, number, args.budget, report)
    )
    require(validate(doc) == eid, "Imported episode does not match request")
    validate_coverage(doc)
    compile_library(copy.deepcopy(doc))
    atomic_json(path, doc)
    print(f"Saved {eid}")


def build():
    from .metrics import add_metrics

    lib = compile_library()
    add_metrics(lib)
    dest = ROOT / "dist"
    with tempfile.TemporaryDirectory(dir=ROOT) as temp:
        stage = Path(temp) / "site"
        shutil.copytree(ROOT / "site", stage)
        atomic_json(stage / "library.json", lib)
        (stage / ".nojekyll").touch()
        # Only a fully validated build is copied into the deployment directory.
        shutil.copytree(stage, dest, dirs_exist_ok=True)
    print(
        f"Built {len(lib['episodes'])} episodes and {len(lib['index'])} indexed senses"
    )


def run():
    p = argparse.ArgumentParser(description="English learning archive")
    subs = p.add_subparsers(dest="command", required=True)
    subs.add_parser(
        "inventory-captions",
        help="Read VTT/SRT from stdin and print alphabetic form counts as JSON",
    )
    captions = subs.add_parser(
        "audit-captions",
        help="Check reviewed cue times against a private VTT or SRT on stdin",
    )
    captions.add_argument("--series", default="2-broke-girls")
    captions.add_argument("--season", type=int, required=True)
    captions.add_argument("--episode", type=int, required=True)
    captions.add_argument("--source", required=True, help="Source ID in the episode")
    captions.add_argument(
        "--update-phrases",
        action="store_true",
        help="Store fresh phrase counts after verifying caption forms and locators",
    )
    captions.add_argument(
        "--candidates",
        action="store_true",
        help="List remaining word forms with frequency for editorial review",
    )
    for name in ("generate", "next", "batch"):
        a = subs.add_parser(name)
        a.add_argument("--series", default="2-broke-girls")
        a.add_argument("--budget", type=float, default=1.00, help="USD per run")
        a.add_argument("--force", action="store_true")
        if name != "next":
            a.add_argument("--season", type=int, required=True)
        if name == "generate":
            a.add_argument("--episode", type=int, required=True)
            a.add_argument(
                "--file", type=Path, help="Import reviewed offline JSON without an API"
            )
        if name == "batch":
            a.add_argument("--first", type=int, default=1)
            a.add_argument("--last", type=int)
    subs.add_parser("build")
    validator = subs.add_parser("validate")
    validator.add_argument(
        "--editorial",
        action="store_true",
        help="Check full-length publication standards for every episode",
    )
    args = p.parse_args()
    logs = ROOT / "logs"
    logs.mkdir(exist_ok=True)
    report = []
    try:
        with (ROOT / ".archive.lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            if args.command == "build":
                build()
            elif args.command == "validate":
                lib = compile_library()
                if args.editorial:
                    for doc in lib["episodes"].values():
                        validate_coverage(doc)
                print(
                    f"Validated {len(lib['episodes'])} episode(s), {len(lib['index'])} senses"
                )
            elif args.command == "inventory-captions":
                _, counts = read_cues(sys.stdin)
                print(json.dumps(counts, ensure_ascii=False, sort_keys=True, indent=2))
            elif args.command == "audit-captions":
                eid = identity(args.series, args.season, args.episode)
                path = DATA / "episodes" / (eid + ".json")
                doc = read(path)
                validate(doc)
                audit(doc, args.source, sys.stdin, args.candidates, args.update_phrases)
                if args.update_phrases:
                    validate(doc)
                    atomic_json(path, doc)
            elif args.command == "generate":
                episode(args, args.season, args.episode, report)
            else:
                require(
                    os.environ.get("ENABLE_" + args.command.upper()) == "1",
                    "This generation mode is disabled",
                )
                catalog = next(s for s in series_list() if s["id"] == args.series)
                selections = [
                    (s, e)
                    for s, count in enumerate(catalog["seasons"], 1)
                    for e in range(1, count + 1)
                ]
                if args.command == "next":
                    selections = [
                        (s, e)
                        for s, e in selections
                        if not (
                            DATA / "episodes" / (identity(args.series, s, e) + ".json")
                        ).exists()
                    ][:1]
                else:
                    identity(args.series, args.season, args.first)
                    last = (
                        args.last
                        if args.last is not None
                        else catalog["seasons"][args.season - 1]
                    )
                    identity(args.series, args.season, last)
                    require(last >= args.first, "Reversed episode range")
                    selections = [
                        (s, e)
                        for s, e in selections
                        if s == args.season and args.first <= e <= last
                    ]
                initial = args.budget
                for s, e in selections:
                    args.budget = initial - sum(x["estimated_usd"] for x in report)
                    episode(args, s, e, report)
    except Exception as err:
        # Validation messages may include model text. Keep logs free of source payloads.
        from jsonschema import ValidationError

        message = (
            "Schema mismatch at " + str(list(err.absolute_path))
            if isinstance(err, ValidationError)
            else str(err)
        )
        logging.basicConfig(
            filename=logs / "errors.log",
            level=logging.ERROR,
            format="%(asctime)s %(message)s",
        )
        logging.error("%s: %s", args.command, message)
        print(message, file=sys.stderr)
        return 1
    finally:
        if report:
            with (logs / "usage.jsonl").open("a") as f:
                for entry in report:
                    print(json.dumps(entry), file=f)
    return 0


if __name__ == "__main__":
    sys.exit(run())
