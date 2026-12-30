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
    # "What work can robots do?", September 2026
    "robot_exposure_tasks.csv": HF + "robot_exposure/robot_exposure_tasks.csv",
    # Stand-in pay figures, used only until the BLS file below is present
    "wage_data.csv": HF + "release_2025_02_10/wage_data.csv",
    "soc_2010_to_2019.csv": "https://www.onetcenter.org/taxonomy/2019/walk/2010_to_2019_Crosswalk.csv?fmt=csv",
    # O*NET 31.1
    "work_activities.csv": ONET + "work_activities.csv",
    "related_occupations.csv": ONET + "related_occupations.csv",
    "job_titles.csv": ONET + "job_titles.csv",
    "education.csv": ONET + "education.csv",
    "job_zones.csv": ONET + "job_zones.csv",
}

# BLS refuses automated downloads, so a person has to save this one in a browser:
# https://www.bls.gov/emp/ind-occ-matrix/occupation.xlsx
BLS_FILE = "occupation.xlsx"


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
