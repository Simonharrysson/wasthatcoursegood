import json
from pathlib import Path


EXPECTED_PROFILES = {
    "AI och maskininlärning": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC17", "TDDE01", "TDDE19", "TGTU99"],
    },
    "Autonoma system": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC17", "TDDE01", "TSBB08", "TSFS12", "TSRT07"],
    },
    "Datorseende och signalanalys": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TSBB06", "TSBB08", "TSBB21"],
    },
    "Datorsystem": {"req_profile_hp": 48, "req_advanced_hp": 30, "req_courses": ["TDDE21"]},
    "Elektronik": {"req_profile_hp": 36, "req_advanced_hp": 30, "req_courses": []},
    "Industriell ekonomi": {
        "req_profile_hp": 30,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC34", "TDDE02", "TDEI74", "TEAE01", "TEIM11", "TEIO06", "TEIO13", "TEIO32", "TEIO90"],
    },
    "Medicinsk informatik": {"req_profile_hp": 36, "req_advanced_hp": 30, "req_courses": ["TBME04", "TBMI19"]},
    "Programmering och algoritmer": {
        "req_profile_hp": 42,
        "req_advanced_hp": 30,
        "req_courses": ["TATA64", "TDDD08", "TDDD14", "TDDD20", "TDDD37", "TDDE34", "TDDE52", "TSIT02"],
    },
    "Spelprogrammering": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TDDC73", "TDDD23", "TDDD57", "TSBK03", "TSBK07"],
    },
    "Storskalig mjukvaruutveckling": {"req_profile_hp": 36, "req_advanced_hp": 30, "req_courses": ["TDDE52"]},
    "System on chip": {"req_profile_hp": 36, "req_advanced_hp": 30, "req_courses": []},
    "Säkra system": {
        "req_profile_hp": 36,
        "req_advanced_hp": 30,
        "req_courses": ["TANA21", "TANA24", "TDDC90", "TDDD89", "TDDE21", "TDDE62", "TDDE63", "TSIT02"],
    },
}


def load_profiles():
    path = Path("data/requirements") / "6CDDD_requirements.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    return {profile["profile_name"]: profile for profile in data["profiles"]}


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
