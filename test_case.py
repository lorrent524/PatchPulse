"""Regression checks for the public analytical snapshot. Run with python -m unittest."""
import unittest

from build import compute
from src.analysis import ROOT, analyze, association, classify, load, states


class PublicCase(unittest.TestCase):
    def setUp(self):
        self.data = load(ROOT / "data/counts.json")

    def test_release(self):
        for name, result in compute().items():
            self.assertEqual((ROOT / name).read_bytes(), result, name)

    def test_windows_and_denominators(self):
        result = analyze(self.data)
        self.assertEqual(
            [(p["complaints"], p["n"], p["up"]) for p in result["phases"]],
            [(350, 6326, 5533), (167, 2045, 1810), (48, 1067, 963), (18, 1230, 1106)],
        )
        self.assertEqual(result["phases"][-1]["improved"], 40)
        self.assertIsNone(result["phases"][0]["complaints_up"])

    def test_unresolved_is_not_necessarily_current(self):
        counts = states({"OO": 2, "OR": 1, "FF": 4, "OF": 1, "QQ": 1})
        self.assertEqual(counts["complaints"], 3)
        self.assertEqual(counts["improved"], 4)
        self.assertEqual(counts["remaining"], 2)

    def test_topic_intersection_counts_a_review_once(self):
        result = classify({"O12_O23": 1, "O1_O3": 1}, states({"OO": 2}))
        self.assertEqual(result["bothSpecific"], 1)
        self.assertEqual(result["differentThemes"], 1)
        self.assertEqual(result["shared"]["2"], 1)
        self.assertEqual(result["shared"]["3"], 0)

    def test_version_evidence_requires_two_explicit_mentions(self):
        self.assertEqual(association({"BV": 2, "IU": 3, "NN": 4})["explicit"], 2)

    def test_receipt_points_to_the_public_checker(self):
        record = load(ROOT / "data/date-receipt.json")
        for field, mode in (("offline", "--check"), ("online", "--fetch")):
            self.assertEqual(record[field].split()[-2:], ["src/check_dates.py", mode])
        self.assertTrue((ROOT / "src/check_dates.py").is_file())

    def test_calendar_gap_is_rejected(self):
        self.data["days"].pop("2025-10-14")
        with self.assertRaisesRegex(ValueError, "calendar"):
            analyze(self.data)

    def test_impossible_votes_are_rejected(self):
        self.data["complaints_up"][-1] = 19
        with self.assertRaisesRegex(ValueError, "vote"):
            analyze(self.data)

    def test_single_reader_cannot_change_published_topic_totals(self):
        self.data["phaseTopics"][-1]["O1_O1"] += 1
        with self.assertRaisesRegex(ValueError, "topic states"):
            analyze(self.data)

    def test_no_interpolated_daily_values(self):
        days = analyze(self.data)["daily"]
        self.assertEqual([d["day"] for d in days if not d["complaints"]],
                         ["2025-11-15", "2025-11-17"])
        peak = max(days, key=lambda d: d["complaints"] / d["n"])
        self.assertEqual((peak["day"], peak["complaints"], peak["n"]),
                         ("2025-10-16", 30, 230))
