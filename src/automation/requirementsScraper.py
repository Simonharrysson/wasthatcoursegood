"""Scraper for programme graduation requirements (Examenskrav) sections.

For each programme code, fetches https://studieinfo.liu.se/program/{code},
extracts the content between the headings "Examenskrav" and "Examensbenämning",
prints it, and writes the cleaned text to data/requirements/{CODE}_requirements.txt.

Run from project root:

    python src/automation/requirementsScraper.py
"""

from __future__ import annotations

import json
import re
import pathlib
import sys
from datetime import datetime, timezone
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


def update_summary_from_text(summary: dict[str, object], text: str) -> None:
    stripped = text.strip()
    if not stripped:
        return

    lower = stripped.lower()

    matches = list(HP_PATTERN.finditer(stripped))
    for idx, match in enumerate(matches):
        value = int(match.group(1))
        prev_context = stripped[max(0, match.start() - 40) : match.start()].lower()
        next_start = matches[idx + 1].start() if idx + 1 < len(matches) else len(stripped)
        segment_to_next = stripped[match.end() : next_start].lower()
        post_context = stripped[match.end() : min(len(stripped), match.end() + 40)].lower()

        has_profile = "profil" in prev_context or "profil" in post_context
        if has_profile:
            current = summary["req_profile_hp"]
            summary["req_profile_hp"] = max(current or 0, value) if current is not None else value

        has_advanced = any(
            marker in segment_to_next
            for marker in ("avancerad nivå", "avanceradnivå", "a-niv", "a nivå")
        )
        if not has_advanced and idx + 1 == len(matches):
            has_advanced = any(
                marker in post_context
                for marker in ("avancerad nivå", "avanceradnivå", "a-niv", "a nivå")
            )
        if has_advanced:
            current = summary["req_advanced_hp"]
            summary["req_advanced_hp"] = max(current or 0, value) if current is not None else value

    codes = {code for code in COURSE_CODE_PATTERN.findall(stripped.upper())}
    if codes:
        existing = summary["req_courses"]
        assert isinstance(existing, list)
        for code in codes:
            if code not in existing:
                existing.append(code)

    notes = summary["notes"]
    assert isinstance(notes, list)
    if stripped not in notes:
        notes.append(stripped)


def summarize_texts(texts: Iterable[str]) -> dict[str, object]:
    summary: dict[str, object] = {
        "req_profile_hp": None,
        "req_advanced_hp": None,
        "req_courses": [],
        "notes": [],
    }
    for text in texts:
        update_summary_from_text(summary, text)
    summary["notes"] = _dedupe(summary["notes"])
    summary["req_courses"] = _dedupe(summary["req_courses"])
    return summary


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


def extract_profiles_section(soup: BeautifulSoup) -> dict[str, object]:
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


def parse_program_page(html: str) -> tuple[dict[str, object], dict[str, object]]:
    soup = BeautifulSoup(html, "html.parser")
    requirements_section = extract_requirements_section(soup)
    profiles_section = extract_profiles_section(soup)
    return requirements_section, profiles_section


def save_outputs(
    code: str,
    section: dict[str, object],
    profiles_section: dict[str, object],
    source_url: str,
) -> tuple[pathlib.Path, pathlib.Path, dict[str, object]]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    timestamp = datetime.now(timezone.utc).isoformat()
    summary = summarize_section(section)
    payload = {
        "program_code": code.upper(),
        "source_url": source_url,
        "scraped_at": timestamp,
        "summary": summary,
        "profiles_overview": profiles_section.get("overview", []),
        "profiles": profiles_section.get("profiles", []),
        "sections": [section],
    }
    json_path = OUTPUT_DIR / f"{code.upper()}_requirements.json"
    json_path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")

    text_path = OUTPUT_DIR / f"{code.upper()}_requirements.txt"
    text_path.write_text(section_to_text(section), encoding="utf-8")

    return json_path, text_path, payload


def main() -> int:
    aggregated: list[dict[str, object]] = []
    try:
        for code in PROGRAM_CODES:
            url = programme_url(code)
            html = fetch_html(url)
            section, profiles_section = parse_program_page(html)
            json_path, text_path, payload = save_outputs(code, section, profiles_section, url)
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
