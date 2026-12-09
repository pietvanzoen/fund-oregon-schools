import unittest
import urllib.parse
from unittest import mock

import hearing_prompt
from hearing_prompt import TERMS, hints, meeting_of, speakers

DATA = {
    "Committees": [{"CommitteeType": "House Interim Committee On", "CommitteeName": "Education"}],
    "CommitteeMembers": [
        {"Title": "Member", "LegislatorCode": "Rep Smith", "Legislator": {"FirstName": "Ann", "LastName": "Smith"}},
        {"Title": "Vice-Chair", "LegislatorCode": "Rep Day", "Legislator": {"FirstName": "Bo", "LastName": "Day"}},
        {"Title": "Chair", "LegislatorCode": "Rep Lee", "Legislator": {"FirstName": "Cy", "LastName": "Lee"}},
    ],
    "CommitteeAgendaItems": [
        {"Comments": "<b>Report</b>\n\tDana Roe, Ph.D., Director, ODE\n\t<i>When available, see OLIS.</i>\n"},
        {"Comments": None},
    ],
    "CommitteeMeetingDocuments": [
        {"Submitter": "staff"},
        {"Submitter": "HED"},
        {"Submitter": "Dana Roe, Director"},
        {"Submitter": "Eli Fox, Analyst, ODE"},
        {"Submitter": None},
    ],
    "CommitteeStaffMembers": [{"FirstName": "Gail", "LastName": "Ng"}],
}


def fake_get(url):
    entity = url.split("odataservice.svc/")[1].split("?")[0]
    filt = urllib.parse.unquote(url)
    if entity in ("CommitteeAgendaItems", "CommitteeMeetingDocuments"):
        assert "MeetingDate eq datetime'2026-12-01T08:30:00'" in filt
    return {"value": DATA[entity]}


class HearingPrompt(unittest.TestCase):
    def test_speakers(self):
        # tab-indented lines only, the part before the first comma, and only if it looks like a name
        assert speakers(
            "<b>X</b>\n\tAl Bee, Chair\n \tDr. Cy Dee, ODE\nZed Ex, not indented\n\t<i>When available</i>"
        ) == [
            "Al Bee",
            "Dr. Cy Dee",
        ]
        assert speakers(None) == []

    def test_hints(self):
        # committee, then chair, vice-chair, members; fixed terms; agenda speakers; submitters (no staff or committee
        # code, no repeat of Dana Roe); staff
        expected = [
            "House Interim Committee on Education",
            "Chair Cy Lee",
            "Vice-Chair Bo Day",
            "Representative Ann Smith",
            *TERMS,
            "Dana Roe",
            "Eli Fox",
            "Gail Ng",
        ]
        assert hints("2025I1", "HED", "2026-12-01T08:30:00", fake_get) == ", ".join(expected)

    def test_meeting_of(self):
        rows = [
            {"url": "https://x/a.mp3", "path": "legislature/video/a.mp3", "notes": "no link"},
            {
                "url": "https://x/b.mp3",
                "path": "legislature/video/b.mp3",
                "notes": "from: player (Meeting Materials: https://olis.oregonlegislature.gov/liz/2025I1/Committees/"
                "HED/2026-12-01-08-30/MeetingMaterials)",
            },
        ]
        with mock.patch.object(hearing_prompt, "read_queue", return_value=rows):
            assert meeting_of("legislature/video/b.mp3") == ("2025I1", "HED", "2026-12-01T08:30:00")
            assert meeting_of("legislature/video/a.mp3") is None
            assert hearing_prompt.for_recording("legislature/video/a.mp3", fake_get) == ""


if __name__ == "__main__":
    unittest.main()
