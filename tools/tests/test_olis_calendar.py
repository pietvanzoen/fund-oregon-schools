import unittest

import helpers  # noqa: F401  (puts tools/ on the import path)
from olis_calendar import MINOR, NOT_POSTED, ap_time, item_text, meeting_rows, merge, queue_rows


def meeting(code, when, status="Scheduled", session="2027R1"):
    url = f"https://olis.oregonlegislature.gov/liz/{session}/Downloads/CommitteeAgenda/{code}/{when.replace('T', '-').replace(':', '-')}"
    return {
        "SessionKey": session,
        "CommitteeCode": code,
        "MeetingDate": when + ":00",
        "MeetingStatus": status,
        "AgendaUrl": url,
    }


def item(code, when, comments, mtype="Informational Meeting", prefix=None, number=None, session="2027R1"):
    return {
        "SessionKey": session,
        "CommitteCode": code,  # sic: the API's spelling
        "MeetingDate": when + ":00",
        "MeetingType": mtype,
        "MeasurePrefix": prefix,
        "MeasureNumber": number,
        "Comments": comments,
    }


SED = "[SRC:legislature/olis/2027R1/agenda_sed_2027-02-02-0800.pdf]"
HED = "[SRC:legislature/olis/2027R1/agenda_hed_2027-02-03-1500.pdf]"
TIMELINE = (
    "# Timeline\n\n| Date | Type | Event | Source |\n|---|---|---|---|\n"
    "| 2027-01-19 | Key dates | Session begins | [SRC:legislature/ors/ors171.html] |\n"
    f"| 2027-01-20 | Public meeting | Senate Committee on Education meets, 8 a.m.: Old | [SRC:legislature/olis/2027R1/agenda_sed_2027-01-20-0800.pdf] |\n"
    f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |\n"
    f"| 2027-02-03 | Public meeting | House Committee on Education meets, 3 p.m.: Was key | {HED} |\n"
    "| 2027-02-24 | Money | Revenue forecast (tentative date) | [SRC:fiscal/oea/2027_forecast-calendar.pdf] |\n"
    "\nAfter the table.\n"
)


class Helpers(unittest.TestCase):
    def test_ap_time(self):
        assert [ap_time(t) for t in ("08:30", "13:00", "12:00", "00:15")] == [
            "8:30 a.m.",
            "1 p.m.",
            "noon",
            "12:15 a.m.",
        ]

    def test_item_text(self):
        # first line, tags stripped; boilerplate, tag lines and deleted items left out; a bill becomes a link
        assert item_text(item("SED", "2027-02-02T08:00", "<b>School Funding</b>\n\tA Person, ODE")) == "School Funding"
        assert item_text(item("SED", "2027-02-02T08:00", "<u>Invited speakers only</u>")) is None
        assert item_text(item("SED", "2027-02-02T08:00", "<b>Language Access Services</b>\nmore")) is None
        assert item_text(item("SFR", "2027-02-02T08:00", "Note:  Meeting with the House Revenue Committee")) is None
        assert item_text(item("SED", "2027-02-02T08:00", "", mtype="Tag Line")) is None
        assert item_text(item("SED", "2027-02-02T08:00", "DELETED: Teacher pay\n")) is None
        assert item_text(item("JWM", "2027-02-02T08:00", "Deleted: HB 2953\n", "Public Hearing", "HB", 2953)) is None
        assert item_text(item("SED", "2027-02-02T08:00", "Costs | [draft] - ADDED\n")) == "Costs / (draft)"
        assert (
            item_text(item("JWMED", "2027-02-02T13:00", "Department of Education\n", "Public Hearing", "SB", 5516))
            == "public hearing on [SB 5516](https://olis.oregonlegislature.gov/liz/2027R1/Measures/Overview/SB5516) (Department of Education)"
        )


class Rows(unittest.TestCase):
    def test_key_minor_cancelled_and_forecast(self):
        meetings = [
            meeting("SED", "2027-02-02T08:00"),
            meeting("HED", "2027-02-03T15:00"),
            meeting("JWMED", "2027-02-04T13:00", status="Cancelled"),
            meeting("JWM", "2027-02-05T09:00"),
            meeting("HREV", "2027-02-24T09:00"),
            meeting("SFR", "2027-02-24T09:00"),
            meeting("HREV", "2027-02-25T08:30"),
        ]
        items = [
            item("SED", "2027-02-02T08:00", "<b>Media Literacy</b>"),
            item("SED", "2027-02-02T08:00", "<b>AI Policy</b>"),
            item("HED", "2027-02-03T15:00", "<b>State School Fund Overview</b>"),
            item("JWM", "2027-02-05T09:00", "Teacher Standards\n", "Work Session", "HB", 2953),
            item("HREV", "2027-02-24T09:00", "<b>Economic and Revenue Forecast</b>"),
            item("SFR", "2027-02-24T09:00", "<b>Economic and Revenue Forecast</b>"),
            item("HREV", "2027-02-25T08:30", "<b>Property tax bills</b>"),
        ]
        rows = meeting_rows(meetings, items, {"2027R1-HB2953"})
        assert rows == [
            f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Media Literacy; AI Policy {MINOR} | {SED} |",
            f"| 2027-02-03 | Public meeting | House Committee on Education meets, 3 p.m.: State School Fund Overview | {HED} |",
            # a bill in analysis/bills.csv makes the row key whatever its title
            (
                "| 2027-02-05 | Public meeting | Joint Committee on Ways and Means meets, 9 a.m.: work session on "
                "[HB 2953](https://olis.oregonlegislature.gov/liz/2027R1/Measures/Overview/HB2953) (Teacher Standards) "
                "| [SRC:legislature/olis/2027R1/agenda_jwm_2027-02-05-0900.pdf] |"
            ),
            # revenue committees: only the forecast, one row for the joint meeting
            (
                "| 2027-02-24 | Public meeting | House Committee on Revenue and Senate Committee on Finance and Revenue meet, 9 a.m.: "
                "Economic and Revenue Forecast | [SRC:legislature/olis/2027R1/agenda_hrev_2027-02-24-0900.pdf] "
                "[SRC:legislature/olis/2027R1/agenda_sfr_2027-02-24-0900.pdf] |"
            ),
        ]

    def test_scheduled_before_the_agenda(self):
        # a scheduled meeting of a tracked committee is listed before its agenda, cited to the archived meeting record;
        # a revenue committee's meeting isn't (only its forecast meetings are listed) (adr/20261219-0110-timeline-event-types.md)
        ms = [meeting("SED", "2027-02-02T08:00"), meeting("HREV", "2027-02-03T08:00")]
        assert meeting_rows(ms, [], set()) == [
            (
                "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
                "| [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
            )
        ]
        no_pdf = meeting("SED", "2027-02-02T08:00") | {"AgendaUrl": None}
        rows = meeting_rows([no_pdf], [item("SED", "2027-02-02T08:00", "State School Fund")], set())
        assert "agenda not posted yet" in rows[0] and "meeting_sed_" in rows[0]

    def test_bill_behind_boilerplate_and_budget_words(self):
        # a bill item whose first line is boilerplate still links its bill and is checked against bills.csv;
        # "budget" makes a row key only in the Education Subcommittee (the full committee hears every agency's budget)
        items = [
            item("JWM", "2027-02-05T09:00", "<u>Invited testimony only</u>\nODE", "Public Hearing", "HB", 2953),
            item("JWM", "2027-02-06T09:00", "Department of Corrections budget\n", "Work Session", "SB", 5504),
            item("JWMED", "2027-02-07T13:00", "Higher Education Coordinating Commission budget\n"),
        ]
        ms = [
            meeting("JWM", "2027-02-05T09:00"),
            meeting("JWM", "2027-02-06T09:00"),
            meeting("JWMED", "2027-02-07T13:00"),
        ]
        rows = meeting_rows(ms, items, {"2027R1-HB2953"})
        assert "public hearing on [HB 2953](" in rows[0] and MINOR not in rows[0]
        assert MINOR in rows[1]
        assert MINOR not in rows[2]

    def test_key_words(self):
        # whole words: "underfunded" and "reserved" don't make a row key; "budget" does except in full Ways and Means
        titles = {"SED": "Underfunded mandates", "HED": "Reserved seating", "JWMED": "K-12 budget", "JWM": "Budget"}
        ms = [meeting(c, f"2027-02-0{i + 2}T08:00") for i, c in enumerate(titles)]
        its = [item(c, f"2027-02-0{i + 2}T08:00", t) for i, (c, t) in enumerate(titles.items())]
        assert [MINOR in r for r in meeting_rows(ms, its, set())] == [True, True, False, True]
        its[1] = item("HED", "2027-02-03T08:00", "Governor's Recommended Budget: K-12 overview")
        assert MINOR not in meeting_rows(ms, its, set())[1]

    def test_queue_rows(self):
        m = meeting("SED", "2027-02-02T08:00")
        ms = [m, meeting("HED", "2027-02-03T15:00", status="Cancelled"), meeting("HREV", "2027-02-03T08:00")]
        its = [item(x["CommitteeCode"], x["MeetingDate"][:16], "<b>Topic</b>") for x in ms]
        rows = queue_rows(ms, meeting_rows(ms, its, set()), {"other.pdf"})
        # only agendas a row cites: not the cancelled meeting, nor a revenue meeting with no forecast
        assert rows == [
            [
                m["AgendaUrl"],
                "legislature/olis/2027R1/agenda_sed_2027-02-02-0800.pdf",
                "Senate Committee on Education agenda, Feb. 2, 2027, 8 a.m.",
                "2027-02-02",
                "agenda",
                "",
            ]
        ]
        assert (
            queue_rows(
                [m], meeting_rows([m], its[:1], set()), {"legislature/olis/2027R1/agenda_sed_2027-02-02-0800.pdf"}
            )
            == []
        )


class RecordQueue(unittest.TestCase):
    def test_queues_the_meeting_record_before_the_agenda(self):
        m = meeting("SED", "2027-02-02T08:00")
        [row] = queue_rows([m], meeting_rows([m], [], set()), set())
        assert row[1:] == [
            "legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json",
            "Senate Committee on Education meeting record, Feb. 2, 2027, 8 a.m.",
            "2027-02-02",
            "meeting record",
            "",
        ]
        assert row[0].startswith("https://api.oregonlegislature.gov/odata/odataservice.svc/CommitteeMeetings?$filter=")
        assert "CommitteeCode%20eq%20'SED'%20and%20MeetingDate%20eq%20datetime'2027-02-02T08:00:00'" in row[0]


class Merge(unittest.TestCase):
    def test_merge(self):
        new = [
            f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Fresh {MINOR} | {SED} |",
            f"| 2027-02-03 | Public meeting | House Committee on Education meets, 3 p.m.: Now minor {MINOR} | {HED} |",
            "| 2027-02-10 | Public meeting | Senate Committee on Education meets, 8 a.m.: New | [SRC:legislature/olis/2027R1/agenda_sed_2027-02-10-0800.pdf] |",
        ]
        out = merge(TIMELINE, new, "2027-01-25")
        assert out == (
            "# Timeline\n\n| Date | Type | Event | Source |\n|---|---|---|---|\n"
            "| 2027-01-19 | Key dates | Session begins | [SRC:legislature/ors/ors171.html] |\n"
            # before today: left as it is
            "| 2027-01-20 | Public meeting | Senate Committee on Education meets, 8 a.m.: Old | [SRC:legislature/olis/2027R1/agenda_sed_2027-01-20-0800.pdf] |\n"
            f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Fresh {MINOR} | {SED} |\n"
            # was key: stays key (the minor marker is dropped)
            f"| 2027-02-03 | Public meeting | House Committee on Education meets, 3 p.m.: Now minor | {HED} |\n"
            "| 2027-02-10 | Public meeting | Senate Committee on Education meets, 8 a.m.: New | [SRC:legislature/olis/2027R1/agenda_sed_2027-02-10-0800.pdf] |\n"
            "| 2027-02-24 | Money | Revenue forecast (tentative date) | [SRC:fiscal/oea/2027_forecast-calendar.pdf] |\n"
            "\nAfter the table.\n"
        )

    def test_merge_keeps_the_maintainers_calls_and_hand_rows(self):
        # a row the maintainer made minor with their own reason stays minor, with that reason, whatever the tool says;
        # a hand-written row citing an agenda (not in the tool's "<committee> meets, ..." form) is never touched
        own = "(minor: a briefing only)"
        hand = "| 2027-02-04 | Key dates | Hand-written note on a hearing | [SRC:legislature/olis/2027R1/agenda_jwm_2027-02-04-0900.pdf] |"
        text = TIMELINE.replace(f"Stale {MINOR}", f"Stale {own}").replace(
            "| 2027-02-24 | Money | Revenue", f"{hand}\n| 2027-02-24 | Money | Revenue"
        )
        out = merge(
            text,
            [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: School funding | {SED} |"],
            "2027-01-25",
        )
        assert (
            f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: School funding {own} | {SED} |"
            in out
        )
        assert hand in out

    def test_merge_types(self):
        # the tool writes Public meeting; a type the maintainer set on its row stays
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        new = [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: School funding | {SED} |"]
        theirs = old.replace("| Public meeting |", "| Money |")
        assert "| 2027-02-02 | Money |" in merge(TIMELINE.replace(old, theirs), new, "2027-01-25")

    def test_merge_replaces_a_row_once_the_agenda_is_posted(self):
        # the "agenda not posted yet" row is the same meeting as the agenda's row: replaced, not doubled
        early = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
            "| [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
        )
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        new = [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: School funding | {SED} |"]
        out = merge(TIMELINE.replace(old, early), new, "2027-01-25")
        assert "agenda not posted yet" not in out and out.count("| 2027-02-02 |") == 1
        # a maintainer's edit of the early row is theirs: the agenda's row isn't added beside it
        mine = early.replace("agenda not posted yet", "agenda not posted yet; expect the budget") + "x"
        mine = mine[:-1].replace("0800.json] |", "0800.json] [SRC:gov/x.pdf] |")
        out = merge(TIMELINE.replace(old, mine), new, "2027-01-25")
        assert "School funding" not in out

    def test_merge_early_rows_carry_no_key_call(self):
        # the early row counts as key only until the agenda: a minor agenda makes the row minor
        early = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
            "| [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
        )
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        new = [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Media {MINOR} | {SED} |"]
        assert f"Media {MINOR}" in merge(TIMELINE.replace(old, early), new, "2027-01-25")
        # but the maintainer's own minor reason on an early row stays
        own = early.replace("yet |", "yet (minor: briefing only) |")
        out = merge(TIMELINE.replace(old, own), [early], "2027-01-25")
        assert "agenda not posted yet (minor: briefing only)" in out

    def test_merge_settles_early_rows_whose_date_has_passed(self):
        # an early row whose meeting passed before the next run is replaced by the agenda's row, or dropped if the
        # meeting has no agenda or was cancelled; the tool's other past rows stay as they are
        early = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
            "| [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
        )
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        new = [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Media {MINOR} | {SED} |"]
        text = TIMELINE.replace(old, early)
        out = merge(text, new, "2027-02-05", since="2027-01-22")
        assert f"Media {MINOR}" in out and NOT_POSTED not in out
        out = merge(text, [], "2027-02-05", since="2027-01-22")
        assert "| 2027-02-02 |" not in out and "agenda_sed_2027-01-20" in out
        # a past row of the tool that isn't early is never rewritten, even when the run sees its meeting again
        past = [f"| 2027-01-20 | Public meeting | Senate Committee on Education meets, 8 a.m.: New | {SED} |"]
        assert "8 a.m.: Old" in merge(TIMELINE, past, "2027-02-05", since="2027-01-15")

    def test_merge_settles_a_meeting_moved_to_another_time(self):
        # the early row's meeting was moved within the day and held before the run: the moved meeting's row replaces it
        early = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
            "| [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
        )
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        moved = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 1 p.m.: School funding "
            "| [SRC:legislature/olis/2027R1/agenda_sed_2027-02-02-1300.pdf] |"
        )
        out = merge(TIMELINE.replace(old, early), [moved], "2027-02-05", since="2027-01-22")
        assert moved in out and NOT_POSTED not in out

    def test_queue_follows_the_merged_rows(self):
        # an agenda row rewritten by the merge (here with the maintainer's minor reason) still gets its agenda queued
        early = (
            "| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: agenda not posted yet "
            "(minor: briefing only) | [SRC:legislature/olis/2027R1/meeting_sed_2027-02-02-0800.json] |"
        )
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        m = meeting("SED", "2027-02-02T08:00")
        rows = meeting_rows([m], [item("SED", "2027-02-02T08:00", "School funding")], set())
        merged = merge(TIMELINE.replace(old, early), rows, "2027-01-25")
        assert "School funding (minor: briefing only)" in merged
        assert [r[1] for r in queue_rows([m], merged.split("\n"), set())] == [
            "legislature/olis/2027R1/agenda_sed_2027-02-02-0800.pdf"
        ]

    def test_merge_leaves_an_edited_row_alone(self):
        # a tool row the maintainer reworded or cited further is theirs: kept as is, and no second row is added
        old = f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Stale {MINOR} | {SED} |"
        edited = f"| 2027-02-02 | Key dates | SED hears media literacy | {SED} [SRC:gov/x.pdf] |"
        new = [f"| 2027-02-02 | Public meeting | Senate Committee on Education meets, 8 a.m.: Fresh {MINOR} | {SED} |"]
        out = merge(TIMELINE.replace(old, edited), new, "2027-01-25")
        assert edited in out and "Fresh" not in out

    def test_merge_drops_gone_meetings(self):
        # a meeting no longer scheduled (cancelled or moved) loses its row; hand-written rows stay
        out = merge(TIMELINE, [], "2027-01-25")
        assert SED not in out and HED not in out and "agenda_sed_2027-01-20" in out and "Revenue forecast" in out


if __name__ == "__main__":
    unittest.main()
