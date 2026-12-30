"""Pay and demand by SOC code: the BLS projections file when present, else the older stand-in."""
import csv
import re
from collections import defaultdict
from pathlib import Path
from statistics import mean

HOURS = 2080


def number(value) -> float | None:
    """BLS cells hold numbers, dashes, and top-coded text such as '>=239,200'."""
    if isinstance(value, (int, float)):
        return float(value)
    found = re.search(r"-?\d[\d,]*\.?\d*", str(value or ""))
    return float(found.group().replace(",", "")) if found else None


def lookup(table: dict, code: str):
    """BLS publishes some jobs only as part of a broader group, for example 25-1000."""
    for key in (code, code[:6] + "0", code[:5] + "00", code[:4] + "000"):
        if key in table:
            return table[key]
    return None


def from_bls(path: Path) -> tuple[dict, dict]:
    from openpyxl import load_workbook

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
        }
    total = table["00-0000"]
    for row in table.values():
        row["hot"] = row["growth"] is not None and row["growth"] > total["growth"]
    meta = {
        "payYear": year, "medianPay": total["pay"], "averageGrowth": total["growth"], "projectionEnd": end,
        "hiring": "hiring grows faster than average",
        "source": {
            "name": "BLS", "detail": f"pay {year}, employment and openings projected to {end}",
            "url": "https://www.bls.gov/emp/tables/occupational-projections-and-characteristics.htm",
        },
    }
    return table, meta


def from_stand_in(wages: Path, walk: Path) -> tuple[dict, dict]:
    """May 2018 pay and openings on 2010 codes, moved to current codes."""
    to_new = defaultdict(set)
    with walk.open(encoding="utf-8-sig") as f:
        for row in csv.reader(f):
            if re.match(r"\d\d-\d{4}", row[0]):
                to_new[row[0]].add(row[2])

    found = defaultdict(list)
    with wages.open(encoding="utf-8-sig") as f:
        for row in csv.DictReader(f):
            pay = number(row["MedianSalary"])
            if not pay or pay < 0:
                continue
            found_openings = number(row["JobForecast"])
            for detail in to_new.get(row["SOCcode"], ()):
                found[detail[:7]].append({
                    "old": row["SOCcode"][:7], "general": detail.endswith(".00"),
                    "pay": pay * HOURS if pay < 500 else pay,
                    "openings": found_openings if found_openings and found_openings > 0 else None,
                    "hot": row["isBright"] == "True",
                })
    table = {}
    for code, rows in found.items():
        # A niche moved in from a catch-all group brings that whole group's figures along, so the job's own
        # old code wins, then codes that became the general entry.
        rows = [r for r in rows if r["old"] == code] or [r for r in rows if r["general"]] or rows
        # Several detailed codes can repeat the figures of one parent, so count each parent once.
        parents = {r["old"]: r for r in rows}.values()
        counts = [r["openings"] for r in parents if r["openings"]]
        table[code] = {
            "pay": int(round(mean(r["pay"] for r in parents), -1)), "people": None, "growth": None,
            "openings": round(sum(counts)) if counts else None, "hot": any(r["hot"] for r in rows),
        }
    meta = {
        "payYear": 2018, "medianPay": 38640, "averageGrowth": None, "projectionEnd": 2028,
        "hiring": "O*NET lists them as having a bright outlook",
        "source": {
            "name": "BLS (2018)", "detail": "May 2018 pay and openings projected to 2028, as republished in the Economic Index",
            "url": "https://huggingface.co/datasets/Anthropic/EconomicIndex/tree/main/release_2025_02_10",
        },
    }
    return table, meta
