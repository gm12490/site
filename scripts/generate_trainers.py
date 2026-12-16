#!/usr/bin/env python3
"""Deterministically extract trainers from Markdown {#instructors-section} blocks."""
from __future__ import annotations

import json
import re
from pathlib import Path

SOURCE_DIRS = (
    Path("pages/training_courses"),
    Path("pages/meetings_workshops"),
    Path("pages/archive"),
)
OUTPUT_FILE = Path("_data/TRAINERS.yaml")

SECTION_RE = re.compile(r"\{#instructors-section\}(.*?)(?:<br\s*/?>|\Z)", re.IGNORECASE | re.DOTALL)
BULLET_RE = re.compile(r"^\s*-\s+(.*)$")


def clean_text(value: str) -> str:
    value = value.replace("**", "").replace("*", "")
    return re.sub(r"\s+", " ", value).strip()


def extract_trainers(repo_root: Path = Path(".")) -> dict[str, str]:
    files: list[Path] = []
    for rel_dir in SOURCE_DIRS:
        base = repo_root / rel_dir
        if base.exists():
            files.extend(p for p in base.rglob("[0-9]*.md") if p.is_file())

    # Sort descending by filename so newer courses win when a trainer has updated affiliation.
    files.sort(key=lambda p: (p.name.lower(), p.as_posix().lower()), reverse=True)

    trainers: dict[str, str] = {}
    for path in files:
        text = path.read_text(encoding="utf-8", errors="replace")
        for match in SECTION_RE.finditer(text):
            for raw_line in match.group(1).splitlines():
                if raw_line.lstrip().startswith("###"):
                    continue
                bullet = BULLET_RE.match(raw_line)
                if not bullet:
                    continue
                parts = bullet.group(1).split(",", 1)
                name = clean_text(parts[0])
                affiliation = clean_text(parts[1]) if len(parts) > 1 else ""
                if name and name not in trainers:
                    trainers[name] = affiliation
    return trainers


def format_yaml(trainers: dict[str, str]) -> str:
    lines: list[str] = []
    for name in sorted(trainers, key=lambda s: s.casefold()):
        key = json.dumps(name, ensure_ascii=False)
        val = json.dumps(trainers[name], ensure_ascii=False)
        lines.append(f"{key}:")
        lines.append(f"  affiliation: {val}")
    return "\n".join(lines) + ("\n" if lines else "")


def main() -> int:
    trainers = extract_trainers()
    OUTPUT_FILE.write_text(format_yaml(trainers), encoding="utf-8", newline="\n")
    print(f"Wrote {len(trainers)} trainers to {OUTPUT_FILE}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
