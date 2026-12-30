"""Pay and demand by SOC code, from table 1.2 of the BLS employment projections."""
import re
from pathlib import Path

from openpyxl import load_workbook


def number(value) -> float | None:
    """BLS cells hold numbers, dashes, and top-coded text such as '>=239,200'."""
    if isinstance(value, (int, float)):
        return float(value)
    found = re.search(r"-?\d[\d,]*\.?\d*", str(value or ""))
    return float(found.group().replace(",", "")) if found else None


def lookup(table: dict, code: str):
    """BLS publishes some jobs only as part of a broader line, for example 31-1120. Totals of whole groups do not count."""
    if code in table:
        return table[code]
    for key in (code[:6] + "0", code[:5] + "00", code[:4] + "000"):
        if key in table and not table[key]["group"]:
            return table[key]
    return None


def from_bls(path: Path) -> tuple[dict, dict]:
    book = load_workbook(path, read_only=True, data_only=True)
    for sheet in book.worksheets:
        rows = [list(r) for r in sheet.iter_rows(values_only=True)]
        head = next((i for i, r in enumerate(rows[:6]) if any("Median annual wage" in str(c) for c in r)), None)
        if head is not None and any("openings" in str(c).lower() for c in rows[head]):
            break
    else:
        raise SystemExit(f"{path.name} has no table with both pay and openings (BLS table 1.2)")

    names = [re.sub(r"\s+", " ", str(c or "")) for c in rows[head]]

    def column(pattern: str) -> int:
        return next(i for i, n in enumerate(names) if re.search(pattern, n, re.I))

    code = column(r"code")
    kind = column(r"Occupation type")
    people = column(r"^Employment, 20\d\d")
    growth = column(r"change, percent")
    openings = column(r"openings")
    pay = column(r"Median annual wage")
    end = int(re.search(r"20(\d\d)\s*[-\u2013]\s*(?:20)?(\d\d)", names[growth]).group(2)) + 2000
    year = int(re.search(r"20\d\d", names[pay]).group())

    table = {}
    for row in rows[head + 1:]:
        soc = str(row[code] or "").strip()
        if not re.fullmatch(r"\d\d-\d{4}", soc):
            continue
        thousands = lambda i: round(v * 1000) if (v := number(row[i])) is not None else None
        table[soc] = {
            "pay": round(v) if (v := number(row[pay])) else None, "people": thousands(people),
            "growth": number(row[growth]), "openings": thousands(openings),
            "group": row[kind] == "Summary",
        }
    total = table["00-0000"]
    meta = {
        "payYear": year, "medianPay": total["pay"], "averageGrowth": total["growth"], "projectionEnd": end,
        "source": {
            "name": "BLS", "detail": f"pay {year}, employment and openings projected to {end}",
            "url": "https://www.bls.gov/emp/tables/occupational-projections-and-characteristics.htm",
        },
    }
    return table, meta
