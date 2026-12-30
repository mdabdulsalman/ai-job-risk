import csv
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import build  # noqa: E402
import pay  # noqa: E402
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
        self.assertEqual(pay.lookup({"25-1000": 1}, "25-1011"), 1)
        self.assertIsNone(pay.lookup({}, "25-1011"))

    def test_bls_table(self):
        from openpyxl import Workbook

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
        self.assertEqual(table["47-2111"], {"pay": 63190, "people": 818700, "growth": 9.4, "openings": 81000, "hot": True})
        self.assertEqual(pay.lookup(table, "29-1241")["pay"], 239200)
        self.assertFalse(table["29-1240"]["hot"])
        self.assertEqual((meta["payYear"], meta["projectionEnd"], meta["medianPay"]), (2025, 2035, 50000))

    def test_stand_in_moves_codes_and_hourly_pay(self):
        with tempfile.TemporaryDirectory() as folder:
            wages, walk = Path(folder) / "w.csv", Path(folder) / "x.csv"
            with wages.open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow(["SOCcode", "MedianSalary", "JobForecast", "isBright"])
                w.writerows([["15-1132.00", 100000, 10, "True"], ["15-1133.00", 110000, 5, "False"], ["27-2011.00", 20, -1, "False"],
                             ["47-4011.00", 59700, 14500, "True"], ["13-1199.01", 70530, 120900, "True"]])
            with walk.open("w", newline="") as f:
                w = csv.writer(f)
                w.writerow(["old", "t", "new", "t"])
                w.writerows([["15-1132.00", "", "15-1252.00", ""], ["15-1133.00", "", "15-1252.00", ""], ["27-2011.00", "", "27-2011.00", ""],
                             ["47-4011.00", "", "47-4011.00", ""], ["13-1199.01", "", "47-4011.01", ""]])
            table, _ = pay.from_stand_in(wages, walk)
        self.assertEqual(table["15-1252"], {"pay": 105000, "people": None, "growth": None, "openings": 15, "hot": True})
        self.assertEqual((table["47-4011"]["pay"], table["47-4011"]["openings"]), (59700, 14500))
        self.assertEqual((table["27-2011"]["pay"], table["27-2011"]["openings"]), (41600, None))


class Jobs(unittest.TestCase):
    def test_general_entry_speaks_for_the_code(self):
        self.assertEqual(build.pick_detail({"11-1011.03": [1], "11-1011.00": [2]}), [2])
        self.assertEqual(build.pick_detail({"11-1011.04": [2], "11-1011.03": [1]}), [1, 2])

    def test_score_shares_out_missing_weight(self):
        self.assertEqual(build.score(0, 1, 1), 10)
        self.assertEqual(build.score(100, 0, None), 0)
        self.assertEqual(build.score(50, None, None), 5)

    def test_build(self):
        rows = [{"occ_code": "15-1251", "title": "Computer Programmers", "observed_exposure": "0.7451"},
                {"occ_code": "47-2111", "title": "Electricians", "observed_exposure": "0"}]
        tasks = {"47-2111": [{"text": "a", "ai": 0, "tier": 2, "share": 0.25}, {"text": "b", "ai": 0, "tier": 1, "share": 0.75}]}
        money = {"15-1251": {"pay": 60000}, "47-2111": {"pay": 70000}}
        a, b = build.build(rows, tasks, money, {}, {}, {"15-1251": ["47-2111", "99-9999"], "47-2111": ["15-1251"]})
        self.assertEqual((a["ai"], a["safer"]), (74.5, [1]))
        self.assertEqual((b["robot"], b["robotBuilt"], b["safer"]), (25.0, 100.0, []))


if __name__ == "__main__":
    unittest.main()
