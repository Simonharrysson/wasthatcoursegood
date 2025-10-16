import textwrap

from src.automation.requirementsScraper import parse_requirements_text, summarize_texts

from pathlib import Path

codes = ["6CDDD", "6CITE", "6CMMM", "6CEMM", "6CDPU", "6CTBI", "6CMED", "6CIII", "6CKEB", "6CMJU", "6CTMA", "6CYYY", ]

def test_general_requirements_parser():    
    for code in codes:
        path = Path("data/requirements") / f"{code}_requirements.txt"
        raw_text = path.read_text(encoding="utf-8")

        nodes, summary, title = parse_requirements_text(raw_text)
        print("summary:", summary)

        # we know the program, 
        assert summary is not None, "Summary should not be None"
        assert isinstance(summary["profiles"], list), "Summary profiles should be a list"

        return

# def test_program_summary_varav_clause():
#     raw = textwrap.dedent(
#         """
#         Examenskrav
#         För att uppfylla examen ska studenten ha fullgjort:
#         - Samtliga obligatoriska kurser.
#         - Minst 90 hp på avancerad nivå. Där ska ingå:
#         - kurser om minst 30 hp på avancerad nivå inom huvudområde Industriell ekonomi
#         - kurser om minst 30 hp på avancerad nivå inom vald masterprofil
#         - examensarbete på 30 hp på avancerad nivå inom vald masterprofil
#         """
#     ).strip()

#     _, summary, title = parse_requirements_text(raw)

#     assert title == "Examenskrav"
#     assert summary["req_profile_hp"] == 30  # thesis ignored for profile total
#     assert summary["req_advanced_hp"] == 30
#     assert summary["req_courses"] == []


# def test_profile_summary_ignores_thesis_hp():
#     texts = [
#         "Obligatoriska kurser minst 30 hp inom profilen.",
#         "Examensarbete på 30 hp på avancerad nivå inom vald masterprofil.",
#     ]
#     summary = summarize_texts(texts)
#     assert summary["req_profile_hp"] == 30
#     assert summary["req_advanced_hp"] == 30


# def test_course_detection_and_default_advanced():
#     raw = textwrap.dedent(
#         """
#         Examenskrav
#         Krav:
#         - minst 36 hp inom profilen
#         - kurs TANA21 måste ingå
#         """
#     ).strip()

#     _, summary, _ = parse_requirements_text(raw)

#     assert summary["req_profile_hp"] == 36
#     assert summary["req_advanced_hp"] == 30  # fallback when no advanced clause
#     assert summary["req_courses"] == ["TANA21"]
