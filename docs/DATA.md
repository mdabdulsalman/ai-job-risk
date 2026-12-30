# Data

`npm run data` downloads the sources to `pipeline/raw` (not committed) and writes `public/data` (committed).

| Figure | Source | Notes |
| :-- | :-- | :-- |
| AI share of a job | Anthropic Economic Index, `labor_market_impacts/2026_12/job_exposure.csv` | Observed exposure, used as published |
| AI share of a task | Same, `task_penetration.csv` | Matched by task text. 99% of tasks match; the rest count as 0 |
| Robot share | "What work can robots do?", `robot_exposure_tasks.csv` | Working time on tasks rated E2 or E3: robots in places made for people |
| "Only in places built for them" | Same | Also counts E1: fenced or purpose-built cells |
| Human strengths | O*NET 31.1 work activities | Importance, rescaled from 1 to 5 to 0 to 100 |
| Degree | O*NET 31.1 education, else job zone | At least half of workers say a bachelor's degree is required |
| Related jobs, other titles | O*NET 31.1 | |
| Pay, openings | See below | |

## Pay and demand

`bls.gov` refuses automated downloads. The pipeline uses `pipeline/raw/occupation.xlsx` when a person has put it there, and reads pay, employment,
growth and openings from its table 1.2. Otherwise it falls back to `wage_data.csv` from the first Economic Index release: May 2018 pay and openings
projected to 2028, moved from 2010 to 2019 occupation codes. The fallback has no employment or growth, so the site hides those. Its "bright
outlook" flag stands in for faster than average growth.

The parser for `occupation.xlsx` is tested against a made-up workbook with the same column names, not yet against the real file.

## What to keep in mind

- Observed exposure measures how people use Anthropic's AI models. It is not a forecast, and it does not count other AI tools.
- Robot ratings were made by a model with web search. They are not measurements.
- Short task wording is cut by rule from the official text. Hovering a task in the report shows the original.
- Everything is about the United States.
