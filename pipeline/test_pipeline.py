import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from openpyxl import Workbook  # noqa: E402

import build  # noqa: E402
import exposure  # noqa: E402
import pay  # noqa: E402
from listing import ALSO, KEEP, is_listed  # noqa: E402
from text import shorten, slugify  # noqa: E402


class Text(unittest.TestCase):
    def test_drops_explanations(self):
        self.assertEqual(
            shorten("Write, update, and maintain computer programs or software packages to handle specific jobs, "
                    "such as tracking inventory, storing or retrieving data, or controlling other equipment."),
            "Write, update, and maintain computer programs or software packages to handle specific jobs",
        )

    def test_stops_before_a_purpose(self):
        self.assertEqual(
            shorten("Consult with managerial, engineering, and technical personnel to clarify program intent, identify problems, and suggest changes."),
            "Consult with managerial, engineering, and technical personnel",
        )

    def test_does_not_split_a_verb_from_its_to(self):
        long = "Meet with staff members every single week and respond to questions from residents about noise, parking, waste and repairs"
        self.assertEqual(shorten(long + "."), long)

    def test_keeps_short_tasks(self):
        self.assertEqual(shorten("Sell tickets."), "Sell tickets")

    def test_slug(self):
        self.assertEqual(slugify("Fine Artists, Including Painters"), "fine-artists-including-painters")


class Pay(unittest.TestCase):
    def test_number(self):
        self.assertEqual(pay.number(">=239,200"), 239200)
        self.assertEqual(pay.number("-6.0"), -6)
        self.assertIsNone(pay.number("\u2014"))

    def test_broader_group(self):
        line, group = {"group": False}, {"group": True}
        self.assertIs(pay.lookup({"31-1120": line}, "31-1121"), line)
        self.assertIsNone(pay.lookup({"11-1000": group}, "11-1031"))
        self.assertIs(pay.lookup({"29-1240": group}, "29-1240"), group)

    def test_bls_table(self):
        book = Workbook()
        book.active.title = "Index"
        sheet = book.create_sheet("Table 1.2")
        sheet.append(["Table 1.2 Occupational projections, 2025\u201335"])
        sheet.append(["2025 National Employment Matrix title", "2025 National Employment Matrix code", "Occupation type",
                      "Employment, 2025", "Employment, 2035", "Employment change, numeric, 2025\u201335",
                      "Employment change, percent, 2025\u201335", "Occupational openings, 2025\u201335 annual average",
                      "Median annual wage, dollars, 2025[1]"])
        sheet.append(["Total, all occupations", "00-0000", "Summary", 170000.0, 175000.0, 5000, 3.1, 19000.0, 50000])
        sheet.append(["Electricians", "47-2111", "Line item", 818.7, 895.8, 77.1, 9.4, 81.0, 63190])
        sheet.append(["Surgeons", "29-1240", "Summary", 50.1, 51.0, 0.9, 1.8, 1.4, ">=239,200"])
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "occupation.xlsx"
            book.save(path)
            table, meta = pay.from_bls(path)
        self.assertEqual(table["47-2111"], {"pay": 63190, "people": 818700, "growth": 9.4, "openings": 81000, "group": False})
        self.assertEqual(table["29-1240"]["pay"], 239200)
        self.assertIsNone(pay.lookup(table, "29-1241"))
        self.assertEqual((meta["payYear"], meta["projectionEnd"], meta["medianPay"]), (2025, 2035, 50000))


class SavedFile(unittest.TestCase):
    def test_the_file_in_the_repository_reads(self):
        table, meta = pay.from_bls(build.BLS_FILE)
        self.assertGreater(len(table), 1000)
        self.assertGreater(meta["medianPay"], 40000)
        self.assertGreater(meta["projectionEnd"], meta["payYear"])
        self.assertGreater(table["29-1141"]["people"], 2_000_000)


class Exposure(unittest.TestCase):
    def test_weights_add_up(self):
        self.assertAlmostEqual(sum(m["weight"] for m in exposure.MEASURES), 1)

    def test_blend(self):
        self.assertAlmostEqual(exposure.blend({"anthropic": 40, "microsoft": 20, "openai": 80}), 45)
        self.assertAlmostEqual(exposure.blend({"anthropic": 40, "microsoft": None, "openai": 100}), 60)

    def test_places_share_ties(self):
        self.assertEqual(exposure.places([0, 0, 5]), [0.25, 0.25, 1])

    def test_agreement_compares_places(self):
        self.assertEqual([exposure.agreement(s) for s in ([0.9, 1.0], [0.5, 0.8], [0.1, 0.9])], ["close", "mixed", "split"])

    def test_ratings_file(self):
        ratings = exposure.load_ratings(build.BLS_AI_FILE)
        self.assertGreater(len(ratings), 800)
        self.assertEqual(ratings["15-1251"], "Very high")


class Listing(unittest.TestCase):
    def test_groups_exceptions_and_single_jobs(self):
        self.assertFalse(is_listed("47-2111"))
        self.assertFalse(is_listed("41-2011"))
        self.assertTrue(is_listed("53-2011"))
        self.assertTrue(is_listed("41-2031"))
        self.assertTrue(is_listed("31-1131"))

    def test_every_single_job_exists(self):
        known = {r["occ_code"] for r in build.rows("job_exposure.csv")} if (build.RAW / "job_exposure.csv").exists() else ALSO | KEEP
        self.assertLessEqual(ALSO | KEEP, known)


class Jobs(unittest.TestCase):
    def test_general_entry_speaks_for_the_code(self):
        self.assertEqual(build.pick_detail({"11-1011.03": [1], "11-1011.00": [2]}), [2])
        self.assertEqual(build.pick_detail({"11-1011.04": [2], "11-1011.03": [1]}), [1, 2])

    def test_missing_figures_count_as_average(self):
        self.assertEqual(build.score(0, 1, 1), 10)
        self.assertEqual(build.score(100, 0, None), 1.2)
        self.assertEqual(build.score(0, None, None), 7.5)

    def test_build(self):
        rows = [{"occ_code": "15-1251", "title": "Computer Programmers", "observed_exposure": "0.7451"},
                {"occ_code": "47-2111", "title": "Electricians", "observed_exposure": "0"},
                {"occ_code": "29-1141", "title": "Registered Nurses", "observed_exposure": "0"}]
        tasks = {"47-2111": [{"text": "a", "ai": 0, "tier": 2, "share": 0.25}, {"text": "b", "ai": 0, "tier": 1, "share": 0.75}]}
        money = {"15-1251": {"pay": 60000}, "47-2111": {"pay": 70000}, "29-1141": {"pay": 80000}}
        measures = {"anthropic": {"15-1251": 74.5, "47-2111": 0, "29-1141": 0}, "microsoft": {"15-1251": 31.4, "47-2111": 0, "29-1141": 0},
                    "openai": {"15-1251": 82, "47-2111": 0, "29-1141": 0}}
        a, b, _ = build.build(rows, measures, {"15-1251": "Very high"}, tasks, money, {}, {}, {"15-1251": ["47-2111", "29-1141", "99-9999"], "47-2111": ["15-1251"]})
        self.assertEqual((a["ai"], a["measures"], a["rating"], a["safer"]), (65.6, [74.5, 31.4, 82], "Very high", [2]))
        self.assertIsNone(b["rating"])
        # Electricians pay more and are safer, but unlisted jobs are never suggested.
        self.assertEqual((a["listed"], b["listed"]), (True, False))
        self.assertEqual((b["robot"], b["robotBuilt"], b["safer"]), (25.0, 100.0, []))


if __name__ == "__main__":
    unittest.main()
