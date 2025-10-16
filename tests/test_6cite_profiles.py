import json
from pathlib import Path


EXPECTED_PROFILES = {
    "AI och maskininlärning": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC17", "TDDE01", "TDDE19", "TGTU99"],
    },
    "Datorsystem": {"req_profile_hp": 48, "req_advanced_hp": 30, "req_courses": ["TDDE21"]},
    "Industriell ekonomi": {
        "req_profile_hp": 30,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC34", "TDDE02", "TDEI74", "TEAE01", "TEIM11", "TEIO06", "TEIO13", "TEIO32", "TEIO90"],
    },
    "Medicinsk informatik": {"req_profile_hp": 36, "req_advanced_hp": 30, "req_courses": ["TBME04", "TBMI19"]},
    "Programmering och algoritmer": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TATA64", "TDDD08", "TDDD14", "TDDD20", "TDDE34", "TDDE52"],
    },
    "Spelprogrammering": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDD23", "TDDD57", "TSBB22", "TSBK03", "TSBK07"],
    },
    "Storskalig mjukvaruutveckling": {"req_profile_hp": 30, "req_advanced_hp": 30, "req_courses": ["TDDE52"]},
    "Säkra system": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC90", "TDDD89", "TDDE21", "TDDE62", "TDDE63", "TFYA87", "TFYB12"],
    },
}


def load_profiles():
    path = Path("data/requirements") / "6CITE_requirements.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {profile["profile_name"]: profile for profile in data["profiles"]}


def load_summary():
    path = Path("data/requirements") / "6CITE_requirements.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return data["summary"]


def test_all_expected_profiles_present():
    profiles = load_profiles()
    assert set(profiles.keys()) == set(EXPECTED_PROFILES.keys())


def test_profile_requirements_values():
    profiles = load_profiles()
    for name, expected in EXPECTED_PROFILES.items():
        profile = profiles[name]
        assert profile["req_profile_hp"] == expected["req_profile_hp"], name
        assert profile["req_advanced_hp"] == expected["req_advanced_hp"], name
        assert profile.get("req_courses", []) == expected["req_courses"], name


def test_program_summary_courses():
    summary = load_summary()
    assert summary["req_profile_hp"] == 30
    assert summary["req_advanced_hp"] == 90
    assert summary["req_courses"] == ["TFYA87", "TFYB12"]
