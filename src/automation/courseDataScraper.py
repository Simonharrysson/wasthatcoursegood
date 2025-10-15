"""Quick-and-dirty scraper for LiU curriculum pages.

Fetches the curriculum for a programme, then extracts everything from the
section titled "Termin 7 HT 2028" (inclusive) down to the end of the page.

Run it from the project root:

    python src/automation/courseDataScraper.py

The script prints the extracted text to stdout and also saves it to
``data/6CITE_term7_down.txt`` for convenience.
"""

from __future__ import annotations

import pathlib
import sys
from typing import Iterable

import requests
from bs4 import BeautifulSoup, Tag
from bs4.element import NavigableString


def getUrl(code: str) -> str:
    return f"https://studieinfo.liu.se/program/{code}#curriculum"


STOP_ID = "164974"
def getOUTPUT_PATH(code: str) -> pathlib.Path:
    return pathlib.Path(f"data/{code}_term7_down.txt")


def fetch_html(url: str) -> str:
    """Return the raw HTML from *url*, raising for HTTP errors."""

    headers = {
        "User-Agent": "LiU-Curriculum-Scraper/1.0 (+https://github.com/)"
    }
    response = requests.get(url, headers=headers, timeout=30)
    response.raise_for_status()
    return response.text


def iter_text_nodes(start: Tag, stop_markers: set[str]) -> Iterable[str]:
    """Yield cleaned text from *start* until the first stop marker is hit."""

    start_text = start.get_text(separator=" ", strip=True)
    if start_text:
        yield start_text

    for element in start.next_elements:
        if isinstance(element, NavigableString):
            text = element.strip()
            if text:
                yield text
            continue

        if isinstance(element, Tag):
            if element.get("id") == STOP_ID:
                return
            if element is not start:
                snippet = element.get_text(separator=" ", strip=True)
                if snippet:
                    if any(marker in snippet for marker in stop_markers):
                        return


def extract_section(html: str, marker: str) -> str:
    """Return the text content from *marker* down to the end of the page."""

    soup = BeautifulSoup(html, "html.parser")

    marker_tag: Tag | None = None
    for tag in soup.find_all(True):
        if marker in tag.get_text(separator=" ", strip=True):
            marker_tag = tag # type: ignore
            break

    if marker_tag is None:
        raise RuntimeError(f"Could not find section marker: {marker!r}")
    
    START_MARKER = "Kurskod Kursnamn Hp Nivå Block"
    STOP_MARKERS = "Programmens upplägg och organisati",

    lines = list(iter_text_nodes(marker_tag, stop_markers=set(STOP_MARKERS)))
    if not lines:
        raise RuntimeError("Marker located but no text could be extracted.")

    return "\n".join(lines)

ed = ["6cddd", "6cite", "6cmmm", "6cemm", "6cdpu", "6ctbi", "6cmed", "6ciii", "6ckeb", "6cmju", "6ctma", "6cyyy", ]

def main() -> int:

    START_MARKER = "Kurskod Kursnamn Hp Nivå Block"
    STOP_MARKERS = "Programmens upplägg och organisati"

    try:
        for code in ed:
            URL = getUrl(code)
            OUTPUT_PATH = getOUTPUT_PATH(code)
            html = fetch_html(URL)
            text = extract_section(html, START_MARKER)
            
            start_index = text.index(START_MARKER) + len(START_MARKER)
            stop_index = text.index(STOP_MARKERS)
            extracted_text = text[start_index:stop_index].strip()

            if not extracted_text:
                print(f"No content found after marker: {START_MARKER}", file=sys.stderr)
                continue
            

            print(f"Extracted {len(extracted_text)} characters of content.")
            print(extracted_text)
            print("\n---\nSaved to:", OUTPUT_PATH)
            
            OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
            OUTPUT_PATH.write_text(extracted_text, encoding="utf-8")
        print(f"Finished processing all programmes ✅")
    except Exception as exc:  # noqa: BLE001 - keep script short & direct
        print(f"error: {exc}", file=sys.stderr)
        return 1

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
