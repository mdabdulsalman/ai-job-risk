# Data

`npm run data` downloads the sources to `pipeline/raw` (not committed), reads the BLS workbook in `pipeline/bls`, and writes `public/data` (committed).

| Figure | Source | Notes |
| :-- | :-- | :-- |
| AI share of a job | Weighted: 50% Anthropic Economic Index (`job_exposure.csv`), 25% Microsoft "Working with AI", 25% OpenAI "GPTs are GPTs" | The reasons are in [RESEARCH.md](RESEARCH.md) |
| Government AI rating | BLS AI exposure categories, `pipeline/bls/ai-exposure-categories.xlsx` | Shown next to our number, not mixed in |
| AI share of a task | Anthropic Economic Index, `task_penetration.csv` | Matched by task text. 99% of tasks match; the rest count as 0 |
| Robot share | "What work can robots do?", `robot_exposure_tasks.csv` | Working time on tasks rated E2 or E3: robots in places made for people |
| "Only in places built for them" | Same | Also counts E1: fenced or purpose-built cells |
| Human strengths | O*NET 31.1 work activities | Importance, rescaled from 1 to 5 to 0 to 100 |
| Degree | O*NET 31.1 education, else job zone | At least half of workers say a bachelor's degree is required |
| Related jobs, other titles | O*NET 31.1 | |
| Pay, employment, growth, openings | BLS Employment Projections 2025 to 2035, table 1.2, `pipeline/bls/occupation.xlsx` | Pay is the 2025 median. Openings are yearly averages |

## Pay and demand

`bls.gov` blocks most scripts, so its two workbooks are kept in the repository. The build stops if it is missing.

BLS lists 755 of the 756 jobs under the same code. Legislators only appear inside a group total, so they show "No data" instead of the group's
figures. The workbook marks yearly pay as unavailable for actors, dancers, and musicians and singers.

## What to keep in mind

- Exposed work is work AI can help with or do. It is not a forecast of lost jobs.
- Robot ratings were made by a model with web search. They are not measurements.
- Short task wording is cut by rule from the official text. Hovering a task in the report shows the original.
- Everything is about the United States.
