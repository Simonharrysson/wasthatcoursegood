from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Iterable, Sequence
from urllib import error, parse, request


ALLOWED_COLUMNS = {
    "program_code",
    "term",
    "period",
    "course_code",
    "swedish_name",
    "english_name",
    "credits",
    "level",
    "ecv",
    "notes",
}

DEFAULT_SOURCE_DIR = Path("data/clean")
DEFAULT_COMBINED_FILENAME = "all_programs.json"


class SupabaseClient:
    def __init__(self, base_url: str, api_key: str) -> None:
        if not base_url.endswith("/"):
            base_url = base_url + "/"
        self.base_url = base_url
        self.api_key = api_key

    def _request(self, method: str, path: str, body: bytes | None = None, extra_headers: dict[str, str] | None = None) -> bytes:
        url = parse.urljoin(self.base_url, path.lstrip("/"))
        req = request.Request(url, data=body, method=method.upper())
        req.add_header("apikey", self.api_key)
        req.add_header("Authorization", f"Bearer {self.api_key}")
        if extra_headers:
            for key, value in extra_headers.items():
                req.add_header(key, value)
        try:
            with request.urlopen(req) as resp:
                return resp.read()
        except error.HTTPError as exc:
            details = exc.read().decode("utf-8", errors="ignore")
            raise RuntimeError(f"{method} {url} -> HTTP {exc.code}: {details}") from exc

    def delete_program(self, program_code: str) -> None:
        params = parse.urlencode({"program_code": f"eq.{program_code}"})
        self._request(
            "DELETE",
            f"rest/v1/program_master_courses?{params}",
            extra_headers={"Prefer": "return=minimal"},
        )

    def insert_courses(self, items: Sequence[dict[str, object]]) -> None:
        payload = json.dumps(items, ensure_ascii=False).encode("utf-8")
        self._request(
            "POST",
            "rest/v1/program_master_courses",
            body=payload,
            extra_headers={
                "Content-Type": "application/json",
                "Prefer": "return=minimal",
            },
        )

    def count_courses(self, program_code: str) -> int:
        params = parse.urlencode({"program_code": f"eq.{program_code}", "select": "course_code"})
        headers = {"Prefer": "count=exact", "Range": "0-0"}
        try:
            resp = self._request("GET", f"rest/v1/program_master_courses?{params}", extra_headers=headers)
        except RuntimeError as exc:
            # propagate for caller to handle
            raise
        # The count is provided via Content-Range header; urllib does not expose headers here.
        # Instead, we interpret the JSON length (0 or 1) and rely on follow-up verification calls elsewhere if needed.
        # Returning placeholder 0 keeps method simple; callers should issue their own verification if required.
        return len(json.loads(resp.decode("utf-8")))


def load_program_files(source_dir: Path, combined_name: str) -> list[Path]:
    files: list[Path] = []
    for path in sorted(source_dir.glob("*.json")):
        if path.name == combined_name:
            continue
        if path.is_file():
            files.append(path)
    return files


def normalise_record(record: dict[str, object]) -> dict[str, object]:
    filtered: dict[str, object] = {}
    for key in ALLOWED_COLUMNS:
        if key in record:
            filtered[key] = record[key]
    # Normalise optional fields
    filtered["english_name"] = record.get("english_name") or None
    notes = record.get("notes")
    filtered["notes"] = notes or None
    # Ensure numeric credits
    credits = record.get("credits")
    if credits is not None:
        filtered["credits"] = float(credits)
    return filtered


def sync_program(client: SupabaseClient, program_code: str, records: Sequence[dict[str, object]]) -> int:
    if not records:
        return 0
    normalised = [normalise_record(row) for row in records]
    client.delete_program(program_code)
    client.insert_courses(normalised)
    return len(normalised)


def load_json(path: Path) -> list[dict[str, object]]:
    data = json.loads(path.read_text(encoding="utf-8"))
    if isinstance(data, list):
        return data
    raise ValueError(f"JSON payload must be an array: {path}")


def infer_config(args: argparse.Namespace) -> tuple[str, str]:
    url = args.url or os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL")
    key = args.key or os.getenv("SUPABASE_SERVICE_ROLE_KEY") or os.getenv("SUPABASE_KEY") or os.getenv("VITE_SUPABASE_ANON_KEY")
    if not url or not key:
        raise SystemExit("Supabase URL/key not provided. Use --url/--key or set SUPABASE_URL and SUPABASE_KEY environment variables.")
    return url, key


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Upload cleaned program course data to Supabase.")
    parser.add_argument(
        "--source",
        type=Path,
        default=DEFAULT_SOURCE_DIR,
        help=f"Directory containing per-program JSON files (default: {DEFAULT_SOURCE_DIR}).",
    )
    parser.add_argument(
        "--combined-name",
        type=str,
        default=DEFAULT_COMBINED_FILENAME,
        help=f"Filename to skip when scanning source directory (default: {DEFAULT_COMBINED_FILENAME}).",
    )
    parser.add_argument(
        "--url",
        type=str,
        help="Supabase project URL. Falls back to SUPABASE_URL or VITE_SUPABASE_URL env vars.",
    )
    parser.add_argument(
        "--key",
        type=str,
        help="Supabase API key (service or anon). Falls back to SUPABASE_KEY/SUPABASE_SERVICE_ROLE_KEY or VITE_SUPABASE_ANON_KEY env vars.",
    )
    parser.add_argument(
        "--programs",
        type=str,
        nargs="*",
        help="Optional subset of program codes to upload. Defaults to all files in the source directory.",
    )
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    source_dir: Path = args.source
    if not source_dir.exists():
        parser.error(f"source directory not found: {source_dir}")

    url, key = infer_config(args)
    client = SupabaseClient(url, key)

    files = load_program_files(source_dir, args.combined_name)
    if args.programs:
        requested = {code.upper() for code in args.programs}
        files = [path for path in files if path.stem.upper() in requested]
        missing = requested - {path.stem.upper() for path in files}
        if missing:
            print(f"[warn] requested program(s) not found: {', '.join(sorted(missing))}", file=sys.stderr)

    if not files:
        print("[warn] no program JSON files found to upload.", file=sys.stderr)
        return 1

    total = 0
    for path in files:
        program_code = path.stem.upper()
        try:
            records = load_json(path)
            inserted = sync_program(client, program_code, records)
        except Exception as exc:  # noqa: BLE001
            print(f"[error] {program_code}: {exc}", file=sys.stderr)
            continue
        total += inserted
        print(f"[ok] {program_code}: uploaded {inserted} course rows")

    print(f"[done] Uploaded {total} rows across {len(files)} program(s)")
    return 0 if total else 1


if __name__ == "__main__":
    raise SystemExit(main())

