"""Builds public/data from the raw sources. Run with: npm run data"""
import csv
import datetime
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
import exposure  # noqa: E402
import pay as pay_data  # noqa: E402
from listing import is_listed  # noqa: E402
from sources import BLS_AI_FILE, BLS_FILE, RAW, fetch_all  # noqa: E402
from text import shorten, slugify  # noqa: E402

OUT = Path(__file__).parent.parent / "public" / "data"
csv.field_size_limit(1 << 28)

# O*NET work activities that machines are weakest at, in plain words
STRENGTHS = {
    "Making Decisions and Solving Problems": "Making the call",
    "Thinking Creatively": "Coming up with ideas",
    "Developing Objectives and Strategies": "Setting direction",
    "Establishing and Maintaining Interpersonal Relationships": "Building trust",
    "Assisting and Caring for Others": "Caring for people",
    "Selling or Influencing Others": "Persuading people",
    "Resolving Conflicts and Negotiating with Others": "Settling disputes",
    "Performing for or Working Directly with the Public": "Dealing with the public",
    "Coordinating the Work and Activities of Others": "Keeping a team in step",
    "Training and Teaching Others": "Teaching others",
    "Coaching and Developing Others": "Coaching people",
    "Judging the Qualities of Objects, Services, or People": "Judging quality",
    "Repairing and Maintaining Mechanical Equipment": "Fixing machines",
    "Handling and Moving Objects": "Working with your hands",
}
SHOWN_STRENGTHS = 6
SHOWN_SAFER = 6
BACHELOR = 6
# A related job has to be exposed at least a fifth less to be offered as safer
CLEARLY_SAFER = 0.8


def rows(name: str):
    with (RAW / name).open(encoding="utf-8-sig", newline="") as f:
        yield from csv.DictReader(f)


def norm(task: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", task.lower()).strip()


def pick_detail(by_detail: dict[str, list]) -> list:
    """O*NET splits some SOC codes further. The .00 entry speaks for the whole code when there is one."""
    general = next((k for k in by_detail if k.endswith(".00")), None)
    if general:
        return by_detail[general]
    return [r for k in sorted(by_detail) for r in by_detail[k]]


def load_tasks(ai_by_task: dict[str, float]) -> dict[str, list[dict]]:
    grouped: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for r in rows("robot_exposure_tasks.csv"):
        code = r["onetsoc_code"]
        grouped[code[:7]][code].append({
            "text": r["task_statement"].strip(),
            "ai": ai_by_task.get(norm(r["task_statement"])),
            "tier": int(r["exposure_tier"][1]) if r["exposure_tier"] else 0,
            "share": float(r["time_share"]),
        })
    out = {}
    for soc, details in grouped.items():
        tasks = pick_detail(details)
        total = sum(t["share"] for t in tasks) or 1
        seen = {}
        for t in tasks:
            t["share"] /= total
            seen.setdefault(norm(t["text"]), t)
        out[soc] = list(seen.values())
    return out


def load_strengths() -> dict[str, list]:
    grouped: dict[str, dict[str, list]] = defaultdict(lambda: defaultdict(list))
    for r in rows("work_activities.csv"):
        if r["Scale ID"] == "IM" and r["Element Name"] in STRENGTHS:
            code = r["O*NET-SOC Code"]
            grouped[code[:7]][code].append((STRENGTHS[r["Element Name"]], float(r["Data Value"])))
    out = {}
    for soc, details in grouped.items():
        values = defaultdict(list)
        for name, v in pick_detail(details):
            values[name].append((v - 1) / 4 * 100)
        ranked = sorted(((n, round(sum(v) / len(v))) for n, v in values.items()), key=lambda x: -x[1])
        out[soc] = [list(x) for x in ranked[:SHOWN_STRENGTHS]]
    return out


def load_degrees() -> dict[str, bool]:
    share: dict[str, dict[str, float]] = defaultdict(lambda: defaultdict(float))
    for r in rows("education.csv"):
        if r["Scale ID"] == "RL":
            code = r["O*NET-SOC Code"]
            share[code[:7]][code] += float(r["Data Value"]) if int(r["Category"]) >= BACHELOR else 0
    out = {soc: sum(d.values()) / len(d) >= 50 for soc, d in share.items()}
    # Jobs without a survey answer fall back to their job zone. Zone 4 and up usually needs a degree.
    for r in rows("job_zones.csv"):
        out.setdefault(r["O*NET-SOC Code"][:7], int(r["Job Zone"]) >= 4)
    return out


def load_related() -> dict[str, list[str]]:
    out: dict[str, list[str]] = defaultdict(list)
    ordered = sorted(rows("related_occupations.csv"), key=lambda r: int(r["Index"]))
    for r in ordered:
        a, b = r["O*NET-SOC Code"][:7], r["Related O*NET-SOC Code"][:7]
        if a != b and b not in out[a]:
            out[a].append(b)
    return out


def load_titles(position: dict[str, int], official: set[str]) -> dict[str, list[int]]:
    out: dict[str, set[int]] = defaultdict(set)
    for r in rows("job_titles.csv"):
        i = position.get(r["O*NET-SOC Code"][:7])
        if i is None:
            continue
        for title in (re.sub(r"\s*\([^)]*\)", "", r["Job Title"]).strip(), r["Short Title"].strip()):
            if title and title.lower() not in official:
                out[title].add(i)
    return {t: sorted(out[t]) for t in sorted(out)}


def ranks(values: list[float | None]) -> list[float | None]:
    """Where each value sits among the others, from 0 to 1."""
    known = sorted(v for v in values if v is not None)
    last = max(1, len(known) - 1)
    place = {v: i / last for i, v in enumerate(known)}
    return [None if v is None else place[v] for v in values]


def score(exposed: float, pay_rank: float | None, growth_rank: float | None) -> float:
    """Half safety, a quarter pay, a quarter growth. A missing figure counts as average, so it neither helps nor hurts."""
    average = lambda v: 0.5 if v is None else v
    return round(10 * (0.5 * (1 - exposed / 100) + 0.25 * average(pay_rank) + 0.25 * average(growth_rank)), 1)


def build(jobs_in: list[dict], measures: dict, ratings: dict, tasks: dict, pay: dict, strengths: dict, degrees: dict, related: dict) -> list[dict]:
    jobs = []
    keys = [m["key"] for m in exposure.MEASURES]
    stands = {k: exposure.places([measures[k].get(r["occ_code"], 0) for r in jobs_in]) for k in keys}
    for i, r in enumerate(jobs_in):
        soc = r["occ_code"]
        seen = {k: measures[k].get(soc) for k in keys}
        mine = tasks.get(soc, [])
        money = pay_data.lookup(pay, soc) or {}
        jobs.append({
            "id": soc, "slug": slugify(r["title"]), "title": r["title"], "listed": is_listed(soc),
            "ai": round(exposure.blend(seen), 1),
            "measures": [None if seen[k] is None else round(seen[k], 1) for k in keys],
            "agreement": exposure.agreement([stands[k][i] for k in keys if seen[k] is not None]),
            "rating": ratings.get(soc),
            # Robots at work in places made for people count. Fenced, purpose-built cells are kept apart.
            "robot": round(100 * sum(t["share"] for t in mine if t["tier"] >= 2), 1),
            "robotBuilt": round(100 * sum(t["share"] for t in mine if t["tier"] >= 1), 1),
            "pay": money.get("pay"), "people": money.get("people"),
            "growth": money.get("growth"), "openings": money.get("openings"),
            "degree": degrees.get(soc), "strengths": strengths.get(soc, []),
        })
    exposed = [max(j["ai"], j["robot"]) for j in jobs]
    pays, growths = ranks([j["pay"] for j in jobs]), ranks([j["growth"] for j in jobs])
    position = {j["id"]: i for i, j in enumerate(jobs)}
    for i, j in enumerate(jobs):
        j["score"] = score(exposed[i], pays[i], growths[i])
        better = [
            k for k in (position.get(c) for c in related.get(j["id"], []))
            if k is not None and jobs[k]["listed"] and "All Other" not in jobs[k]["title"] and j["pay"] and jobs[k]["pay"] and jobs[k]["pay"] > j["pay"]
            and round(exposed[k]) < round(exposed[i]) and exposed[k] <= exposed[i] * CLEARLY_SAFER
        ]
        j["safer"] = better[:SHOWN_SAFER]
    return jobs


def main() -> None:
    fetch_all()
    ai_by_task = {norm(r["task"]): float(r["penetration"]) for r in rows("task_penetration.csv")}
    tasks = load_tasks(ai_by_task)
    pay, meta = pay_data.from_bls(BLS_FILE)

    measures, ratings = exposure.load(RAW), exposure.load_ratings(BLS_AI_FILE)
    jobs = build(list(rows("job_exposure.csv")), measures, ratings, tasks, pay, load_strengths(), load_degrees(), load_related())
    position = {j["id"]: i for i, j in enumerate(jobs)}
    titles = load_titles(position, {j["title"].lower() for j in jobs})

    index = {
        "meta": {
            "built": datetime.date.today().isoformat(),
            **{k: meta[k] for k in ("payYear", "medianPay", "averageGrowth", "projectionEnd")},
            "measures": [{k: m[k] for k in ("name", "kind", "weight", "detail", "url")} for m in exposure.MEASURES],
            "sources": [
                {"name": "What work can robots do?", "detail": "robot exposure of O*NET tasks, September 2026 (CC BY 4.0)",
                 "url": "https://www.anthropic.com/research/what-work-can-robots-do"},
                {"name": "O*NET", "detail": "tasks, titles, skills and related jobs, USDOL/ETA (CC BY 4.0, modified)",
                 "url": "https://www.onetcenter.org/database.html"},
                meta["source"],
            ],
        },
        "jobs": jobs,
    }

    by_group: dict[str, dict[str, list]] = defaultdict(dict)
    for j in jobs:
        shown = []
        for t in sorted(tasks.get(j["id"], []), key=lambda t: -t["share"]):
            short = shorten(t["text"])
            entry = {"short": short, "ai": round((t["ai"] or 0) * 100), "robot": t["tier"] >= 2}
            if short != t["text"].rstrip("."):
                entry["full"] = t["text"]
            shown.append(entry)
        by_group[j["id"][:2]][j["id"]] = shown

    (OUT / "tasks").mkdir(parents=True, exist_ok=True)
    write = lambda path, data: path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    write(OUT / "jobs.json", index)
    write(OUT / "titles.json", titles)
    for group, data in by_group.items():
        write(OUT / "tasks" / f"{group}.json", data)

    every = [t for j in jobs for t in tasks.get(j["id"], [])]
    print(f"{len(jobs)} jobs, {len(every)} tasks, {len(titles)} other titles")
    print(f"tasks with an AI measurement: {sum(t['ai'] is not None for t in every) / max(1, len(every)):.0%}")
    print(f"jobs with pay: {sum(j['pay'] is not None for j in jobs)}, without tasks: {sum(not tasks.get(j['id']) for j in jobs)}")


if __name__ == "__main__":
    main()
