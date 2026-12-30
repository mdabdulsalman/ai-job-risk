"""The AI share of a job: a weighted mix of three published measures. docs/RESEARCH.md explains the choice of weights."""
import csv
from collections import defaultdict
from pathlib import Path
from statistics import mean

from openpyxl import load_workbook

# Weights have to add up to 1. Change them here, then run: npm run data
MEASURES = [
    {
        "key": "anthropic", "weight": 0.50, "name": "Anthropic Economic Index", "kind": "use",
        "detail": "tasks people are seen giving to AI at work, December 2026 update (MIT)",
        "url": "https://www.anthropic.com/economic-index",
    },
    {
        "key": "microsoft", "weight": 0.25, "name": "Microsoft, Working with AI", "kind": "use",
        "detail": "work activities people complete with Copilot, version 1.1 (CC BY 4.0)",
        "url": "https://arxiv.org/abs/2507.07935",
    },
    {
        "key": "openai", "weight": 0.25, "name": "OpenAI, GPTs are GPTs", "kind": "potential",
        "detail": "tasks AI could at least halve the time for, average of human and model ratings (MIT)",
        "url": "https://www.science.org/doi/10.1126/science.adj0998",
    },
]


def rows(path: Path):
    with path.open(encoding="utf-8-sig", newline="") as f:
        yield from csv.DictReader(f)


def load(raw: Path) -> dict[str, dict[str, float]]:
    """Each measure as a share of the job from 0 to 100, by SOC code."""
    anthropic = {r["occ_code"]: float(r["observed_exposure"]) * 100 for r in rows(raw / "job_exposure.csv")}
    microsoft = {r["SOC Code"]: float(r["ai_applicability_score"]) * 100 for r in rows(raw / "microsoft_applicability.csv")}
    detail: dict[str, dict[str, float]] = defaultdict(dict)
    for r in rows(raw / "openai_exposure.csv"):
        # "Beta" counts a task fully when AI alone speeds it up, and half when it needs extra software.
        code = r["O*NET-SOC Code"]
        detail[code[:7]][code] = (float(r["dv_rating_beta"]) + float(r["human_rating_beta"])) / 2 * 100
    openai = {soc: d.get(f"{soc}.00", mean(d.values())) for soc, d in detail.items()}
    return {"anthropic": anthropic, "microsoft": microsoft, "openai": openai}


def blend(values: dict[str, float | None]) -> float:
    """Weighted average. A measure that skips a job hands its weight to the others."""
    known = [(m["weight"], values[m["key"]]) for m in MEASURES if values.get(m["key"]) is not None]
    return sum(w * v for w, v in known) / sum(w for w, _ in known)


def places(values: list[float]) -> list[float]:
    """Where each value stands among all jobs, 0 to 1. Ties share the middle place."""
    order = sorted(values)
    first, count = {}, defaultdict(int)
    for i, v in enumerate(order):
        first.setdefault(v, i)
        count[v] += 1
    return [(first[v] + (count[v] - 1) / 2) / max(1, len(values) - 1) for v in values]


def agreement(stands: list[float]) -> str:
    """Compares places, not raw values, because the three measures use different yardsticks."""
    gap = max(stands) - min(stands)
    return "close" if gap <= 0.2 else "mixed" if gap <= 0.45 else "split"


def load_ratings(path: Path) -> dict[str, str]:
    """The Bureau of Labor Statistics' own category, shown next to our number and never mixed into it."""
    sheet = load_workbook(path, read_only=True, data_only=True).worksheets[0]
    known = {"Low", "Moderate", "High", "Very high"}
    return {str(r[1]).strip(): r[-1] for r in sheet.iter_rows(values_only=True) if r[-1] in known}
