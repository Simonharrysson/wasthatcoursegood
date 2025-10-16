"""Scraper for programme graduation requirements (Examenskrav) sections.

For each programme code, fetches https://studieinfo.liu.se/program/{code},
extracts the content between the headings "Examenskrav" and "Examensbenämning",
prints it, and writes the cleaned text to data/requirements/{CODE}_requirements.txt.

Run from project root:

    python src/automation/requirementsScraper.py
"""

from __future__ import annotations

import json
import pathlib
import re
import sys
import unicodedata
from datetime import datetime, timezone
from functools import lru_cache
from typing import Iterable, Iterator
from urllib import request

from bs4 import BeautifulSoup, Tag
from bs4.element import NavigableString


START_HEADING = "Examenskrav"
STOP_HEADING = "Examensbenämning"
HP_PATTERN = re.compile(r"(\d+)\s*hp", re.IGNORECASE)
COURSE_CODE_PATTERN = re.compile(r"\b[A-ZÅÄÖ]{2,6}\d{2}\b")
PROGRAM_CODES: tuple[str, ...] = (
    "6CITE",
    "6CDDD",
    "6CDPU",
    "6CEMM",
    "6CIII",
    "6CKEB",
    "6CMED",
    "6CMJU",
    "6CMMM",
    "6CTBI",
    "6CTMA",
    "6CYYY",
)
OUTPUT_DIR = pathlib.Path("data/requirements")
USER_AGENT = "LiU-Requirements-Scraper/1.0 (+https://github.com/)"

GLOBAL_REQUIRED_COURSES: dict[str, list[str]] = {
    "6CDDD": ["TANA21", "TANA24", "TDDD89", "TQXX33"],
}


def programme_url(code: str) -> str:
    return f"https://studieinfo.liu.se/program/{code.lower()}"


def fetch_html(url: str) -> str:
    headers = {"User-Agent": USER_AGENT}
    req = request.Request(url, headers=headers)
    with request.urlopen(req, timeout=30) as resp:
        return resp.read().decode("utf-8", errors="ignore")


def find_heading(soup: BeautifulSoup, label: str) -> Tag:
    target = label.lower()
    for tag in soup.find_all(["h1", "h2", "h3", "h4", "h5", "h6"]):
        text = tag.get_text(strip=True)
        if text.lower() == target:
            return tag
    raise RuntimeError(f"Could not locate heading: {label!r}")


def find_heading_contains(soup: BeautifulSoup, keyword: str) -> Tag | None:
    target = keyword.lower()
    for tag in soup.find_all(["h1", "h2", "h3", "h4", "h5", "h6"]):
        text = tag.get_text(strip=True)
        if target in text.lower():
            return tag
    return None


def iter_between(start_tag: Tag, stop_tag: Tag) -> Iterator[Tag | NavigableString]:
    current = start_tag.next_sibling
    while current is not None and current is not stop_tag:
        yield current
        current = current.next_sibling


def normalize_text(text: str) -> str:
    return " ".join(text.split())


def parse_list_items(list_tag: Tag) -> list[dict[str, object]]:
    items: list[dict[str, object]] = []
    for li in list_tag.find_all("li", recursive=False):
        primary_text: str | None = None
        additional_texts: list[str] = []
        sublists: list[list[dict[str, object]]] = []
        for child in li.contents:
            if isinstance(child, NavigableString):
                fragment = normalize_text(child)
                if fragment:
                    if primary_text is None:
                        primary_text = fragment
                    else:
                        additional_texts.append(fragment)
            elif isinstance(child, Tag):
                if child.name in {"ul", "ol"}:
                    parsed = parse_list_items(child)
                    if parsed:
                        sublists.append(parsed)
                else:
                    fragment = normalize_text(child.get_text(" ", strip=True))
                    if fragment:
                        if primary_text is None:
                            primary_text = fragment
                        else:
                            additional_texts.append(fragment)
        item: dict[str, object] = {}
        if primary_text:
            item["text"] = primary_text
        if additional_texts:
            sublists.append([{"text": text} for text in additional_texts])
        if sublists:
            item["subitems"] = [entry for sub in sublists for entry in sub]
        if item:
            items.append(item)
    return items


def append_node(nodes: list[dict[str, object]], node: dict[str, object]) -> None:
    if node.get("type") and any(node.values()):
        nodes.append(node)


def process_element(element: Tag | NavigableString, nodes: list[dict[str, object]]) -> None:
    if isinstance(element, NavigableString):
        text = normalize_text(element.strip())
        if text:
            append_node(nodes, {"type": "paragraph", "text": text})
        return

    if element.name in {"ul", "ol"}:
        items = parse_list_items(element)
        if items:
            append_node(nodes, {"type": "list", "items": items})
        return

    if element.name in {"h3", "h4", "h5"}:
        text = normalize_text(element.get_text(" ", strip=True))
        if text:
            append_node(nodes, {"type": "subheading", "text": text})
        return

    if element.name == "p":
        text = normalize_text(element.get_text(" ", strip=True))
        if text:
            append_node(nodes, {"type": "paragraph", "text": text})
        return

    # Container tags: visit children
    for child in element.contents:
        process_element(child, nodes)


def extract_requirements_section(soup: BeautifulSoup) -> dict[str, object]:
    start_tag = find_heading(soup, START_HEADING)
    stop_tag = start_tag.find_next(
        lambda t: isinstance(t, Tag)
        and t.name in {"h1", "h2", "h3", "h4", "h5", "h6"}
        and STOP_HEADING.lower() in t.get_text(strip=True).lower()
    )
    if stop_tag is None:
        raise RuntimeError(f"Could not locate stop heading after {START_HEADING!r}")

    nodes: list[dict[str, object]] = []
    for element in iter_between(start_tag, stop_tag):
        process_element(element, nodes)

    nodes = [node for node in nodes if node.get("type")]
    if not nodes:
        raise RuntimeError("Heading located but no structured content extracted.")

    return {
        "title": start_tag.get_text(" ", strip=True),
        "nodes": nodes,
    }


def section_to_text(section: dict[str, object]) -> str:
    lines: list[str] = []

    def render_nodes(nodes: list[dict[str, object]], prefix: str = "") -> None:
        for node in nodes:
            ntype = node.get("type")
            if ntype == "paragraph":
                lines.append(f"{prefix}{node.get('text','')}".strip())
            elif ntype == "subheading":
                lines.append(f"{prefix}{node.get('text','')}".strip())
            elif ntype == "list":
                items = node.get("items", [])
                if isinstance(items, list):
                    for item in items:
                        text = item.get("text", "") if isinstance(item, dict) else str(item)
                        lines.append(f"{prefix}- {text}".strip())
                        subitems = item.get("subitems") if isinstance(item, dict) else None
                        if isinstance(subitems, list) and subitems:
                            render_nodes([{"type": "list", "items": subitems}], prefix + "  ")

    title = section.get("title")
    if isinstance(title, str) and title.strip():
        lines.append(title.strip())
    nodes = section.get("nodes", [])
    if isinstance(nodes, list):
        render_nodes(nodes)
    return "\n".join(line for line in lines if line)


def _dedupe(sequence: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in sequence:
        if item not in seen:
            seen.add(item)
            result.append(item)
    return result


def parse_requirements_text(text: str) -> tuple[list[dict[str, object]], dict[str, object], str]:
    lines = [line.rstrip() for line in text.splitlines()]
    lines = [line for line in lines if line is not None]
    if not lines:
        return [], {"req_profile_hp": None, "req_advanced_hp": None, "req_courses": [], "notes": []}, ""

    title = lines[0].strip() or "Examenskrav"
    body_lines = lines[1:]

    nodes: list[dict[str, object]] = []
    list_buffer: list[str] = []
    summary_inputs: list[str] = []

    def flush_list_buffer() -> None:
        nonlocal list_buffer
        if list_buffer:
            items = [{"text": item} for item in list_buffer]
            nodes.append({"type": "list", "items": items})
            summary_inputs.extend(list_buffer)
            list_buffer = []

    for raw_line in body_lines:
        line = raw_line.strip()
        if not line:
            flush_list_buffer()
            continue
        if line.startswith("-"):
            item_text = line[1:].strip()
            if item_text:
                list_buffer.append(item_text)
            continue
        flush_list_buffer()
        nodes.append({"type": "paragraph", "text": line})
        summary_inputs.append(line)

    flush_list_buffer()

    statements = summary_inputs if summary_inputs else [line.strip() for line in lines if line.strip()]
    summary = summarize_texts(statements)
    if summary.get("req_advanced_hp") is None:
        summary["req_advanced_hp"] = 30

    return nodes, summary, title


def update_summary_from_text(summary: dict[str, object], text: str) -> None:
    stripped = text.strip()
    if not stripped:
        return

    notes = summary["notes"]
    assert isinstance(notes, list)
    notes.append(stripped)

    courses = summary["req_courses"]
    assert isinstance(courses, list)
    for code in COURSE_CODE_PATTERN.findall(stripped.upper()):
        if code not in courses:
            courses.append(code)

    lowered = stripped.lower()
    matches = list(HP_PATTERN.finditer(stripped))
    if not matches:
        return

    profile_keywords = (
        "masterprofil",
        "profil",
        "master profile",
        "masterprofilen",
        "profilen",
    )
    advanced_keywords = ("avancerad nivå", "avanceradnivå", "a-niv", "a nivå")

    def match_context(match: re.Match[str]) -> str:
        start = match.start()
        end = match.end()
        return lowered[max(0, start - 60) : min(len(stripped), end + 60)]

    def is_thesis_match(match: re.Match[str]) -> bool:
        context = match_context(match)
        return "examensarbete" in context or "thesis" in context

    if "varav" in lowered and len(matches) >= 2:
        varav_index = lowered.find("varav")
        before = [
            int(m.group(1))
            for m in matches
            if m.start() < varav_index and not is_thesis_match(m)
        ]
        after = [
            int(m.group(1))
            for m in matches
            if m.start() > varav_index and not is_thesis_match(m)
        ]
        if any(keyword in lowered for keyword in profile_keywords):
            if before:
                max_before = max(before)
                summary["_profile_acc"] = summary.get("_profile_acc", 0) + max_before
            if after:
                summary.setdefault("_advanced_candidates", []).extend(after)
        return

    for match in matches:
        value = int(match.group(1))
        context = match_context(match)
        if "examensarbete" in context or "thesis" in context:
            continue
        has_profile = any(keyword in context for keyword in profile_keywords)
        has_advanced = any(keyword in context for keyword in advanced_keywords)

        if has_profile:
            summary["_profile_acc"] = summary.get("_profile_acc", 0) + value
        if has_profile and has_advanced:
            summary.setdefault("_advanced_candidates", []).append(value)
        if not has_profile and has_advanced and summary["req_advanced_hp"] is None:
            summary["req_advanced_hp"] = value


def summarize_texts(texts: Iterable[str]) -> dict[str, object]:
    summary: dict[str, object] = {
        "req_profile_hp": None,
        "req_advanced_hp": None,
        "req_courses": [],
        "notes": [],
        "_profile_acc": 0,
        "_advanced_candidates": [],
    }
    for text in texts:
        update_summary_from_text(summary, text)
    summary["notes"] = _dedupe(summary["notes"])
    summary["req_courses"] = _dedupe(summary["req_courses"])
    profile_acc = summary.pop("_profile_acc", 0)
    advanced_candidates = summary.pop("_advanced_candidates", [])
    if profile_acc:
        if summary["req_profile_hp"] is None:
            summary["req_profile_hp"] = profile_acc
        else:
            summary["req_profile_hp"] = max(summary["req_profile_hp"], profile_acc)
    if advanced_candidates:
        candidate = min(advanced_candidates)
        if summary["req_advanced_hp"] is None:
            summary["req_advanced_hp"] = candidate
        else:
            summary["req_advanced_hp"] = min(summary["req_advanced_hp"], candidate)
    if summary["req_profile_hp"] is None:
        summary["req_profile_hp"] = 30
    if summary["req_advanced_hp"] is None:
        summary["req_advanced_hp"] = 30
    return summary


@lru_cache(maxsize=None)
def load_plan_text(program_code: str) -> str | None:
    path = pathlib.Path("data") / f"{program_code.lower()}_term7_down.txt"
    if not path.exists():
        return None
    return path.read_text(encoding="utf-8")


def normalize_label(value: str) -> str:
    text = unicodedata.normalize("NFKD", value).lower()
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    text = text.split("/")[0]
    text = text.replace("—", "").strip()
    return text


def extract_courses_from_plan_block(block: str) -> list[tuple[str, str]]:
    course_pattern = re.compile(r"\b[A-ZÅÄÖ]{2,}\w*\d{2}\b")
    matches = list(course_pattern.finditer(block))
    courses: list[tuple[str, str]] = []
    for idx, match in enumerate(matches):
        start = match.start()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(block)
        segment = block[start:end]
        parts = segment.split()
        if not parts:
            continue
        code = parts[0]
        credit_idx: int | None = None
        for token_index, token in enumerate(parts[1:], start=1):
            canon = token.rstrip("*").replace(",", "").replace("/", "")
            if canon.isdigit():
                credit_idx = token_index
                break
        if credit_idx is None or credit_idx + 3 >= len(parts):
            continue
        ecv = parts[credit_idx + 3]
        if "O" in ecv.upper():
            courses.append((code, segment))
    return courses


@lru_cache(maxsize=None)
def parse_plan_courses(program_code: str) -> tuple[dict[str, list[str]], list[str]]:
    plan_text = load_plan_text(program_code)
    if not plan_text:
        override = GLOBAL_REQUIRED_COURSES.get(program_code.upper(), [])
        return {}, sorted(override)

    termin7_match = re.search(r"termin\s*7", plan_text, re.IGNORECASE)
    if termin7_match:
        plan_text = plan_text[termin7_match.start() :]

    pattern = re.compile(r"Inriktning:\s*(.*?)\s+—", re.IGNORECASE)
    matches = list(pattern.finditer(plan_text))

    profile_map: dict[str, set[str]] = {}
    global_courses: set[str] = set()

    def add_global(segment: str) -> None:
        keywords = ("profil", "inriktning", "examensarbete")
        for code, entry in extract_courses_from_plan_block(segment):
            context = entry.lower()
            if any(keyword in context for keyword in keywords):
                continue
            global_courses.add(code)

    prev_end = 0
    for idx, match in enumerate(matches):
        start = match.start()
        if start > prev_end:
            add_global(plan_text[prev_end:start])

        name_norm = normalize_label(match.group(1))
        block_end = matches[idx + 1].start() if idx + 1 < len(matches) else len(plan_text)
        termin_pos = plan_text.find("\nTermin", match.end())
        if termin_pos != -1 and termin_pos < block_end:
            block_end = termin_pos
        block = plan_text[match.end() : block_end]
        entries = extract_courses_from_plan_block(block)
        for code, segment in entries:
            context = segment.lower()
            if "examensarbete" in context or "ska ing\u00e5 i examen" in context:
                global_courses.add(code)
            else:
                profile_map.setdefault(name_norm, set()).add(code)
        prev_end = block_end

    if prev_end < len(plan_text):
        add_global(plan_text[prev_end:])

    override = GLOBAL_REQUIRED_COURSES.get(program_code.upper(), [])
    global_courses.update(override)

    profile_map_sorted = {name: sorted(courses) for name, courses in profile_map.items()}
    return profile_map_sorted, sorted(global_courses)


def extract_texts_from_item(item: dict[str, object]) -> list[str]:
    texts: list[str] = []
    text = item.get("text")
    if isinstance(text, str):
        texts.append(text)
    subitems = item.get("subitems")
    if isinstance(subitems, list):
        for sub in subitems:
            if isinstance(sub, dict):
                texts.extend(extract_texts_from_item(sub))
    return texts


def collect_texts_from_nodes(nodes: list[dict[str, object]]) -> list[str]:
    texts: list[str] = []
    for node in nodes:
        node_type = node.get("type")
        if node_type in {"paragraph", "subheading"}:
            text = node.get("text")
            if isinstance(text, str):
                texts.append(text)
        elif node_type == "list":
            items = node.get("items", [])
            if isinstance(items, list):
                for item in items:
                    if isinstance(item, dict):
                        texts.extend(extract_texts_from_item(item))
    return texts


def summarize_section(section: dict[str, object]) -> dict[str, object]:
    nodes = section.get("nodes", [])
    texts = collect_texts_from_nodes(nodes) if isinstance(nodes, list) else []
    return summarize_texts(texts)


def extract_profiles_section(
    soup: BeautifulSoup,
    program_code: str,
    profile_course_map: dict[str, list[str]],
) -> dict[str, object]:
    start_tag = find_heading_contains(soup, "profiler")
    stop_tag = find_heading_contains(soup, "undervisnings- och arbetsformer")
    if start_tag is None or stop_tag is None:
        return {"title": None, "overview": [], "profiles": []}

    overview_notes: list[str] = []
    profile_items: list[dict[str, object]] = []

    for element in iter_between(start_tag, stop_tag):
        if isinstance(element, NavigableString):
            text = normalize_text(element.strip())
            if text:
                overview_notes.append(text)
        elif isinstance(element, Tag):
            if element.name in {"p", "h3", "h4", "h5"}:
                text = normalize_text(element.get_text(" ", strip=True))
                if text:
                    overview_notes.append(text)
            if element.name in {"ul", "ol"}:
                items = parse_list_items(element)
                if items:
                    profile_items.extend(items)

    default_profile_hp: int | None = None
    for note in overview_notes:
        lowered = note.lower()
        if "profil" in lowered:
            values = [int(match) for match in HP_PATTERN.findall(note)]
            if values:
                candidate = max(values)
                if "inklusive examensarbete" in lowered or "including thesis" in lowered:
                    candidate = max(candidate - 30, 0)
                if default_profile_hp is None or candidate > default_profile_hp:
                    default_profile_hp = candidate

    profiles: list[dict[str, object]] = []
    for item in profile_items:
        name = item.get("text", "")
        if not isinstance(name, str) or not name.strip():
            continue
        name = name.strip()
        texts = extract_texts_from_item(item)
        detail_texts = [t for t in texts if t.strip()]
        if detail_texts and detail_texts[0].strip().lower() == name.lower():
            detail_texts = detail_texts[1:]
        summary = summarize_texts(detail_texts)
        notes = summary.get("notes", [])
        if isinstance(notes, list) and notes and notes[0].strip().lower() == name.lower():
            notes = notes[1:]
        summary_notes = _dedupe(note for note in notes if note.strip()) if notes else []
        plan_courses = profile_course_map.get(normalize_label(name), [])
        existing_courses = summary.get("req_courses") or []
        combined_courses = sorted({*existing_courses, *plan_courses})
        summary["req_courses"] = combined_courses
        if summary.get("req_profile_hp") is None and default_profile_hp is not None:
            summary["req_profile_hp"] = default_profile_hp
        if summary.get("req_profile_hp") is None and detail_texts:
            summary["req_profile_hp"] = summarize_texts(detail_texts).get("req_profile_hp")
        if summary.get("req_profile_hp") is None:
            summary["req_profile_hp"] = summarize_texts(overview_notes).get("req_profile_hp", 30)
        profiles.append(
            {
                "profile_name": name,
                "req_profile_hp": summary.get("req_profile_hp"),
                "req_advanced_hp": summary.get("req_advanced_hp"),
                "req_courses": summary.get("req_courses"),
                "notes": summary_notes,
            }
        )

    return {
        "title": start_tag.get_text(" ", strip=True),
        "overview": _dedupe(note for note in overview_notes if note.strip()),
        "profiles": profiles,
    }


def parse_program_page(html: str, program_code: str) -> tuple[dict[str, object], dict[str, object], list[str]]:
    soup = BeautifulSoup(html, "html.parser")
    profile_course_map, global_courses = parse_plan_courses(program_code)
    requirements_section = extract_requirements_section(soup)
    profiles_section = extract_profiles_section(soup, program_code, profile_course_map)
    return requirements_section, profiles_section, global_courses


def save_outputs(
    code: str,
    section: dict[str, object],
    profiles_section: dict[str, object],
    global_courses: list[str],
    source_url: str,
) -> tuple[pathlib.Path, pathlib.Path, dict[str, object]]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).isoformat()
    text_output = section_to_text(section)
    parsed_nodes, summary, title = parse_requirements_text(text_output)
    existing_courses = summary.get("req_courses") or []

    global_course_set = {
        course
        for course in global_courses
        if isinstance(course, str) and not course.upper().startswith("TQ")
    }
    profile_course_set: set[str] = set()
    for profile in profiles_section.get("profiles", []):
        if isinstance(profile, dict):
            courses = profile.get("req_courses") or []
            if isinstance(courses, list):
                for course in courses:
                    if isinstance(course, str):
                        profile_course_set.add(course)

    existing_course_set = {course for course in existing_courses if isinstance(course, str)}

    if global_course_set:
        allowed_courses = global_course_set
    else:
        allowed_courses = existing_course_set | profile_course_set

    if allowed_courses:
        filtered_existing = sorted(existing_course_set & allowed_courses)
    else:
        filtered_existing = sorted(existing_course_set)

    summary["req_courses"] = sorted({*filtered_existing, *global_course_set})

    payload = {
        "program_code": code.upper(),
        "source_url": source_url,
        "scraped_at": timestamp,
        "summary": summary,
        "profiles_overview": profiles_section.get("overview", []),
        "profiles": profiles_section.get("profiles", []),
        "sections": [
            {
                "title": title,
                "nodes": parsed_nodes,
                "text": text_output,
            }
        ],
    }

    json_path = OUTPUT_DIR / f"{code.upper()}_requirements.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    text_path = OUTPUT_DIR / f"{code.upper()}_requirements.txt"
    text_path.write_text(text_output, encoding="utf-8")

    return json_path, text_path, payload


def main() -> int:
    aggregated: list[dict[str, object]] = []
    try:
        for code in PROGRAM_CODES:
            url = programme_url(code)
            html = fetch_html(url)
            section, profiles_section, global_courses = parse_program_page(html, code)
            json_path, text_path, payload = save_outputs(code, section, profiles_section, global_courses, url)
            total_chars = len(section_to_text(section))
            print(f"[ok] {code}: structured ({total_chars} chars) -> {json_path.name}, {text_path.name}")
            aggregated.append(
                {
                    "program_code": code.upper(),
                    "summary": payload.get("summary"),
                    "profiles": payload.get("profiles", []),
                    "source_url": url,
                }
            )
    except Exception as exc:  # noqa: BLE001
        print(f"[error] {exc}", file=sys.stderr)
        return 1

    summary_path = OUTPUT_DIR / "requirements_summary.json"
    summary_payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "programs": aggregated,
    }
    summary_path.write_text(json.dumps(summary_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[ok] Summary written to {summary_path.relative_to(pathlib.Path('.'))}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
