"""Where every raw file comes from, and a polite downloader."""
import time
import urllib.error
import urllib.request
from pathlib import Path

RAW = Path(__file__).parent / "raw"

HF = "https://huggingface.co/datasets/Anthropic/EconomicIndex/resolve/main/"
ONET = "https://www.onetcenter.org/dl_files/database/db_31_1_csv/"

FILES = {
    # Observed AI exposure, December 2026 update
    "job_exposure.csv": HF + "labor_market_impacts/2026_12/job_exposure.csv",
    "task_penetration.csv": HF + "labor_market_impacts/2026_12/task_penetration.csv",
    # "Working with AI" v1.1 and "GPTs are GPTs", both pinned to one version
    "microsoft_applicability.csv": "https://raw.githubusercontent.com/microsoft/working-with-ai/"
    "550c00c9d1b054ac78b87da3a26165bace334779/ai_applicability_scores.csv",
    "openai_exposure.csv": "https://raw.githubusercontent.com/openai/GPTs-are-GPTs/"
    "0471612fef3cc22b74fb884d27bff9dbd3770582/data/occ_level.csv",
    # "What work can robots do?", September 2026
    "robot_exposure_tasks.csv": HF + "robot_exposure/robot_exposure_tasks.csv",
    # O*NET 31.1
    "work_activities.csv": ONET + "work_activities.csv",
    "related_occupations.csv": ONET + "related_occupations.csv",
    "job_titles.csv": ONET + "job_titles.csv",
    "education.csv": ONET + "education.csv",
    "job_zones.csv": ONET + "job_zones.csv",
}

# BLS refuses scripts, so these two are saved by hand and kept in the repository. Replace them once a year from
# https://www.bls.gov/emp/ind-occ-matrix/occupation.xlsx and .../ai-exposure-categories.xlsx
BLS_FILE = Path(__file__).parent / "bls" / "occupation.xlsx"
BLS_AI_FILE = Path(__file__).parent / "bls" / "ai-exposure-categories.xlsx"


def fetch(name: str, url: str, tries: int = 5) -> None:
    target = RAW / name
    if target.exists():
        return
    RAW.mkdir(exist_ok=True)
    request = urllib.request.Request(url, headers={"User-Agent": "occupation-data-builder/1.0"})
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                part = target.with_suffix(".part")
                with part.open("wb") as out:
                    while chunk := response.read(1 << 20):
                        out.write(chunk)
                part.rename(target)
            print(f"downloaded {name}")
            return
        except urllib.error.HTTPError as error:
            if error.code != 429 or attempt == tries - 1:
                raise
            wait = int(error.headers.get("Retry-After") or 30)
            print(f"{name}: asked to wait {wait}s")
            time.sleep(wait + 1)


def fetch_all() -> None:
    for name, url in FILES.items():
        fetch(name, url)
