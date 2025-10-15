from __future__ import annotations

import argparse
import json
import re
import sys
from dataclasses import dataclass, field
from pathlib import Path
from typing import Iterable, Iterator, List, Sequence


COURSE_CODE_RE = re.compile(r"^[A-ZÅÄÖ0-9]{2,}\d{2}$")
CREDIT_RE = re.compile(r"^\d+(?:[.,]\d+)?\*?$")
LEVEL_RE = re.compile(r"^(?:[A-Z]\d[A-Z]|-)$")
ECV_TOKEN_RE = re.compile(r"^[A-Z0-9]{1,4}$")
DEFAULT_START_MARKER = "Termin 7"

IGNORED_NOTE_PHRASES = [
    "Prelimin\u00e4ra kurser",
    "Prelimin\u00e4ra",
    "Prel\u00e4min\u00e4ra",  # allow for common scrape typos
    "Prelimin\u00e4r",
    "Kursen l\u00e4ses \u00f6ver flera perioder",
]


@dataclass
class ParsedCourse:
    program_code: str
    term_no: int
    semester: str
    year: str
    term: str
    term_label: str
    period: str
    course_code: str
    swedish_name: str
    english_name: str | None
    credits: float
    level: str
    block: str
    ecv_tokens: List[str] = field(default_factory=list)
    notes: List[str] = field(default_factory=list)

    def is_valid(self) -> bool:
        if self.credits <= 0 or self.credits > 45:
            return False
        if not self.period or not self.term:
            return False
        if not LEVEL_RE.match(self.level.strip()):
            return False
        if self.swedish_name.strip().lower().startswith(("eller ", "termin ", "period ")):
            return False
        return True

    def to_dict(self) -> dict[str, object]:
        return {
            "program_code": self.program_code,
            "term_no": self.term_no,
            "semester": self.semester,
            "year": self.year,
            "term": self.term,
            "term_label": self.term_label,
            "period": self.period,
            "course_code": self.course_code,
            "swedish_name": self.swedish_name,
            "english_name": self.english_name,
            "credits": self.credits,
            "level": self.level,
            "block": self.block or None,
            "ecv": "/".join(self.ecv_tokens) if self.ecv_tokens else None,
            "notes": "; ".join(self.notes) if self.notes else None,
        }


def tokenize_program_text(text: str, start_marker: str) -> list[str]:
    if start_marker:
        start_idx = text.find(start_marker)
        if start_idx != -1:
            text = text[start_idx:]
    return text.split()


def is_course_code(token: str) -> bool:
    return bool(COURSE_CODE_RE.match(token.upper()))


def is_credit_token(token: str) -> bool:
    return bool(CREDIT_RE.match(token))


def split_ecv(value: str) -> list[str]:
    if not value:
        return []
    parts = []
    for chunk in value.split("/"):
        chunk = chunk.strip()
        if not chunk:
            continue
        if chunk not in parts:
            parts.append(chunk)
    return parts


def clean_note(raw: str) -> str | None:
    stripped = re.sub(r"\s+", " ", raw).strip(" ;-")
    if not stripped:
        return None
    for phrase in IGNORED_NOTE_PHRASES:
        stripped = stripped.replace(phrase, "")
    stripped = re.sub(r"\s+", " ", stripped).strip(" ;-")
    return stripped or None


def parse_program_courses(
    text: str,
    program_code: str,
    start_marker: str = DEFAULT_START_MARKER,
) -> list[ParsedCourse]:
    tokens = tokenize_program_text(text, start_marker)
    headers = {"Kurskod", "Kursnamn", "Hp", "Niv\u00e5", "Block", "VOF"}

    courses: list[ParsedCourse] = []

    term_no: int | None = None
    semester: str | None = None
    year: str | None = None
    term_label: str | None = None
    term_note: str | None = None
    period: str | None = None

    i = 0
    length = len(tokens)

    while i < length:
        token = tokens[i]

        if token == "Termin" and i + 3 < length:
            raw_no = tokens[i + 1]
            raw_semester = tokens[i + 2]
            raw_year = tokens[i + 3]
            if raw_no.isdigit():
                term_no = int(raw_no)
                semester = raw_semester
                year = raw_year
                term_label = f"Termin {term_no} {semester} {year}"
                term_note_tokens: list[str] = []
                i += 4
                while i < length and tokens[i] not in headers | {"Period", "Termin"}:
                    term_note_tokens.append(tokens[i])
                    i += 1
                term_note = clean_note(" ".join(term_note_tokens))
                while i < length and tokens[i] in headers:
                    i += 1
                period = None
                continue

        if token == "Period" and i + 1 < length:
            period = f"P{tokens[i + 1]}"
            i += 2
            continue

        if token in headers:
            i += 1
            continue

        if term_no is None or semester is None or year is None or period is None:
            i += 1
            continue

        if not is_course_code(token):
            i += 1
            continue

        course_code = token.upper()
        i += 1

        name_parts: list[str] = []
        while i < length and not is_credit_token(tokens[i]):
            name_parts.append(tokens[i])
            i += 1

        if i >= length:
            break

        credit_token = tokens[i]
        i += 1
        star = credit_token.endswith("*")
        credits_value = float(credit_token.rstrip("*").replace(",", "."))

        if i >= length:
            break
        level = tokens[i]
        i += 1

        block = ""
        if i < length:
            block = tokens[i]
            i += 1

        if i >= length:
            break
        ecv = tokens[i]
        i += 1

        note_tokens: list[str] = []
        while i < length:
            next_token = tokens[i]
            if next_token in {"Period", "Termin"} or next_token in headers or is_course_code(next_token):
                break
            if next_token.startswith("*") or next_token in {"Anm:", "Kommentar:"} or note_tokens:
                note_tokens.append(next_token)
                i += 1
                continue
            break

        name = re.sub(r"\s+", " ", " ".join(name_parts).replace(" - ", "-")).strip()
        notes: list[str] = []

        block_note = clean_note(f"Block {block}") if block else None
        if block_note:
            notes.append(block_note)
        if star:
            notes.append("Spans multiple periods")

        explicit_note = clean_note(" ".join(note_tokens))
        if explicit_note:
            notes.append(explicit_note)
        if term_note:
            notes.append(term_note)

        parsed = ParsedCourse(
            program_code=program_code,
            term_no=term_no,
            semester=semester,
            year=year,
            term=f"{semester}{year}",
            term_label=term_label or f"Termin {term_no}",
            period=period,
            course_code=course_code,
            swedish_name=name,
            english_name=None,
            credits=credits_value,
            level=level,
            block=block,
            ecv_tokens=split_ecv(ecv),
            notes=list(dict.fromkeys(notes)),
        )
        parsed.ecv_tokens = [token for token in parsed.ecv_tokens if ECV_TOKEN_RE.match(token)]
        if parsed.is_valid():
            courses.append(parsed)

    return aggregate_duplicates(courses)


def aggregate_duplicates(courses: Sequence[ParsedCourse]) -> list[ParsedCourse]:
    aggregated: dict[tuple[str, str, str, str], ParsedCourse] = {}

    for course in courses:
        key = (course.program_code, course.term, course.period, course.course_code)
        existing = aggregated.get(key)
        if existing is None:
            aggregated[key] = course
            continue

        if course.swedish_name and course.swedish_name != existing.swedish_name:
            preferred, alternate = sorted(
                [existing.swedish_name, course.swedish_name],
                key=len,
            )
            existing.swedish_name = preferred
            discrepancy = clean_note(f"Alias: {alternate}")
            if discrepancy and discrepancy not in existing.notes:
                existing.notes.append(discrepancy)

        if 0 < course.credits <= 45 and course.credits != existing.credits:
            existing.credits = course.credits
        if course.level and LEVEL_RE.match(course.level) and course.level != existing.level:
            existing.level = course.level
        if course.block and course.block != existing.block:
            existing.block = course.block

        for token in course.ecv_tokens:
            if token not in existing.ecv_tokens:
                existing.ecv_tokens.append(token)

        for note in course.notes:
            if note not in existing.notes:
                existing.notes.append(note)

    return list(aggregated.values())


def discover_program_files(source_dir: Path) -> Iterator[Path]:
    for path in sorted(source_dir.glob("*_term7_down.txt")):
        if path.is_file():
            yield path


def derive_program_code(path: Path) -> str:
    stem = path.stem.split("_")[0]
    return stem.upper()


def write_json(path: Path, payload: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def process_program_file(
    path: Path,
    output_dir: Path,
    start_marker: str,
) -> list[ParsedCourse]:
    program_code = derive_program_code(path)
    text = path.read_text(encoding="utf-8")
    courses = parse_program_courses(text, program_code, start_marker=start_marker)
    output_path = output_dir / f"{program_code}.json"
    write_json(output_path, [course.to_dict() for course in courses])
    return courses


def build_argument_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Normalize curriculum text dumps into structured JSON.",
    )
    parser.add_argument(
        "--source",
        type=Path,
        default=Path("data"),
        help="Directory containing *_term7_down.txt files (default: data).",
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path("data/clean"),
        help="Directory for generated JSON files (default: data/clean).",
    )
    parser.add_argument(
        "--combined-name",
        type=str,
        default="all_programs.json",
        help="Filename for the combined output (default: all_programs.json).",
    )
    parser.add_argument(
        "--start-marker",
        type=str,
        default=DEFAULT_START_MARKER,
        help="Substring that marks the first relevant term (default: 'Termin 7').",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_argument_parser()
    args = parser.parse_args(argv)

    if not args.source.exists():
        parser.error(f"source directory not found: {args.source}")

    all_programs: dict[str, list[dict[str, object]]] = {}
    total_courses = 0

    for path in discover_program_files(args.source):
        try:
            courses = process_program_file(path, args.output, args.start_marker)
        except Exception as exc:  # noqa: BLE001
            print(f"[error] {path.name}: {exc}", file=sys.stderr)
            continue
        serialised = [course.to_dict() for course in courses]
        all_programs[derive_program_code(path)] = serialised
        total_courses += len(serialised)
        print(f"[ok] {path.name}: {len(serialised)} courses -> {(args.output / (derive_program_code(path) + '.json'))}")

    if all_programs:
        combined_path = args.output / args.combined_name
        write_json(combined_path, all_programs)
        print(f"[ok] Combined payload: {combined_path} ({total_courses} courses)")
    else:
        print("[warn] No program files processed.", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
