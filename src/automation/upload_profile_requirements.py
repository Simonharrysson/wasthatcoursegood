"""Upload profile-level requirements extracted from requirements_scraper.

Reads data/requirements/requirements_summary.json and updates
program_master_profiles records in Supabase using the REST API.
"""

from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
from typing import Any, Iterable
from urllib import error, parse, request

SUMMARY_PATH = Path("data/requirements/requirements_summary.json")
DEFAULT_HEADERS = {"Content-Type": "application/json"}


def load_summary(path: Path) -> dict[str, Any]:
    if not path.exists():
        raise FileNotFoundError(f"Summary file not found: {path}")
    return json.loads(path.read_text(encoding="utf-8"))


def infer_credentials(args: argparse.Namespace) -> tuple[str, str]:
    url = args.url or os.getenv("SUPABASE_URL") or os.getenv("VITE_SUPABASE_URL")
    key = (
        args.key
        or os.getenv("SUPABASE_SERVICE_ROLE_KEY")
        or os.getenv("SUPABASE_KEY")
        or os.getenv("VITE_SUPABASE_ANON_KEY")
    )
    if not url or not key:
        raise SystemExit("Supabase URL/key missing. Use --url/--key or set SUPABASE_URL and SUPABASE_KEY.")
    if not url.endswith("/"):
        url = url + "/"
    return url, key


def encode_filter(params: dict[str, str]) -> str:
    pairs: list[str] = []
    for key, value in params.items():
        pairs.append(f"{parse.quote(key)}={parse.quote(value, safe='.*')}")
    return "&".join(pairs)


def patch_profile(base_url: str, api_key: str, program_code: str, profile_name: str, payload: dict[str, Any]) -> bool:
    params = encode_filter(
        {
            "program_code": f"eq.{program_code}",
            "profile_name": f"eq.{profile_name}",
        }
    )
    url = parse.urljoin(base_url, f"rest/v1/program_master_profiles?{params}")
    req = request.Request(url, method="PATCH")
    req.add_header("apikey", api_key)
    req.add_header("Authorization", f"Bearer {api_key}")
    req.add_header("Prefer", "return=representation")
    for key, value in DEFAULT_HEADERS.items():
        req.add_header(key, value)
    data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    try:
        with request.urlopen(req, data=data, timeout=30) as resp:
            body = resp.read()
            if not body:
                return False
            returned = json.loads(body.decode("utf-8"))
            return bool(returned)
    except error.HTTPError as exc:
        details = exc.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"PATCH {url} -> HTTP {exc.code}: {details}") from exc


def record_payload(profile: dict[str, Any]) -> dict[str, Any]:
    notes_list = profile.get("notes") or []
    if not isinstance(notes_list, Iterable):
        notes_list = []
    notes_text = "\n".join(str(note).strip() for note in notes_list if str(note).strip())
    payload: dict[str, Any] = {
        "req_profile_hp": profile.get("req_profile_hp"),
        "req_advanced_hp": profile.get("req_advanced_hp"),
        "required_courses": profile.get("req_courses") or None,
        "notes": notes_text or None,
    }
    return payload


def main(argv: Iterable[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Upload per-profile requirements to Supabase.")
    parser.add_argument("--summary", type=Path, default=SUMMARY_PATH, help="Path to requirements_summary.json")
    parser.add_argument("--url", type=str, help="Supabase project URL")
    parser.add_argument("--key", type=str, help="Supabase API key")
    parser.add_argument("--programs", type=str, nargs="*", help="Optional subset of program codes to upload")
    args = parser.parse_args(list(argv) if argv is not None else None)

    summary = load_summary(args.summary)
    programs = summary.get("programs", [])
    if args.programs:
        wanted = {code.upper() for code in args.programs}
        programs = [p for p in programs if p.get("program_code") in wanted]

    if not programs:
        print("No programs to process.")
        return 0

    base_url, api_key = infer_credentials(args)

    updated = 0
    skipped = 0
    for program in programs:
        code = program.get("program_code")
        profiles = program.get("profiles") or []
        if not code or not profiles:
            continue
        for profile in profiles:
            name = profile.get("profile_name")
            if not name:
                continue
            payload = record_payload(profile)
            try:
                changed = patch_profile(base_url, api_key, code, name, payload)
            except RuntimeError as exc:
                print(f"[error] {code} / {name}: {exc}")
                continue
            if changed:
                updated += 1
                print(f"[ok] {code} / {name}: updated")
            else:
                skipped += 1
                print(f"[warn] {code} / {name}: no matching record")

    print(f"Done. Updated {updated} profile(s); {skipped} skipped (no match).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

