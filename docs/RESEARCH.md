# Which sources should the AI score use?

Research from 30 December 2026.

## Short answer

Use three AI sources in place of one, and show the US government's own rating beside the result.

| Source | What it measures | Weight |
| :-- | :-- | --: |
| Anthropic Economic Index, December 2026 | Tasks people are seen giving to AI at work | 50% |
| Microsoft, Working with AI, v1.1 | Work activities people complete with Copilot | 25% |
| OpenAI, GPTs are GPTs | Tasks AI could at least halve the time for | 25% |
| US Bureau of Labor Statistics (BLS) category | Government rating built from five studies | Shown, not mixed in |

Robots stay a separate score from one source, because we found no second open dataset that rates robots per job.

LinkedIn has no open data for this. Indeed has good open data, but on hiring by sector, not on AI risk by job.

## Why one source was not enough

The old score used only the Anthropic data. It is the most detailed source, but it shows 0% for any job its users do not happen to have.

- 399 of 756 jobs scored under 1%.
- BLS rates 64 of those as high exposure. Civil engineers, social workers and interior designers are examples.

With three sources, 20 jobs score under 1%.

## Does the mix work better?

Numbers are rank correlations: 1 means two sources order all jobs the same way.

| Score | Against the ILO index | Against the BLS category |
| :-- | --: | --: |
| Old score, one source | 0.66 | 0.81 |
| **New mix, 50/25/25** | **0.84** | **0.95** |
| 40/30/30 | 0.85 | 0.95 |
| Equal thirds | 0.85 | 0.95 |
| 60/20/20 | 0.83 | 0.95 |

- **The ILO test is the fair one.** The UN's labour agency made its index separately, and neither we nor BLS use it. The gain of 0.18 is well outside chance (95% range 0.14 to 0.21).
- **It is not perfect.** The ILO index measures what AI could do, so it leans towards the OpenAI source.
- **The BLS match is partly built in.** BLS uses the same three studies plus two more.
- **The exact weights hardly matter.** Every mix above orders the jobs almost the same way (0.997 or higher).

So the weights are a judgement, not a calculation. Real use gets 75% because it shows what is happening now. Anthropic gets the largest part because it is measured task by task and matches the task lists on the site. Microsoft balances it with a different group of users.

## What the score cannot say

- **It does not predict job losses.** We found almost no link between any source and the government's job growth forecast to 2035 (0.02 to 0.15).
- **There is some link with hiring.** Across 46 Indeed sectors, more exposed ones have lost more job ads since November 2022 (-0.43). Over the last 12 months the link is weak (-0.12). Interest rates and the end of the 2022 hiring boom could explain part of this.
- **The studies are not equally fresh.** OpenAI's ratings date from 2023, Microsoft's use data is mostly from 2024, and Anthropic's is from August and November 2025.

## Sources we looked at and left out

| Source | Open data? | Decision |
| :-- | :-- | :-- |
| [BLS AI exposure categories](https://www.bls.gov/emp/publications/ai-exposure-categories.htm) | Yes, public domain | Shown next to the score. Mixing it in would count the same studies twice |
| [ILO index, Working Paper 140](https://github.com/pgmyrek/2025_genai_scores_isco08) | Yes, CC BY 4.0 | Kept as our independent test. It uses international job codes, so it is the best base for a version outside the US |
| [Indeed Job Postings Index](https://github.com/hiring-lab/job_postings_tracker) | Yes, CC BY 4.0, weekly | Not about AI, and by 47 sectors. A good fit for a "hiring now" line in the report |
| Indeed GenAI Skill Transformation Index | No download found | Reports only |
| [LinkedIn Economic Graph](https://economicgraph.linkedin.com/data-for-impact) | No | Institutions can apply for access. Its published studies give totals, not a table of jobs |
| [Felten, Raj and Seamans](https://github.com/AIOE-Data/AIOE) | Yes, no licence stated | Orders jobs much like OpenAI (0.88) and uses 2010 job codes |
| Eisfeldt and others | No download found | Uses the same method as OpenAI |
| Frey and Osborne, 2013 | Yes | Made long before today's AI |
| UK government | Partly | UK job codes. Useful for a UK version |

## Similar websites

We could not open these sites from our tools. This table comes from search results that quote them, so check a site before relying on a detail.

| Site | How it scores | Worth noting |
| :-- | :-- | :-- |
| willaitakemyjob.tech | Anthropic data plus robot ratings | The model for this project. Read directly |
| [willrobotstakemyjob.com](https://willrobotstakemyjob.com/about/calculations) | Own model on O*NET ratings, plus visitor votes | Best known. Adds a 0 to 10 job score from pay, growth, openings and risk |
| [aiexposure.org](https://www.aiexposure.org/methodology) | Frey and Osborne 30%, OECD 20%, BLS projections 20%, layoffs 15%, generative AI 15% | 925 jobs. The only one found that publishes its weights, but the largest one goes to a 2013 study |
| [Kickresume](https://willaitakemyjob.kickresume.com/) | Anthropic use data, with estimates where it has gaps | 756 jobs in four risk bands |
| [Timbrica](https://timbrica.com/en/ai-job-risk) | Anthropic use data | Risk gauge and task list |
| [Tufts Digital Planet](https://digitalplanet.tufts.edu/ai-and-the-emerging-geography-of-american-job-risk-page/) | Own job risk index | Shows risk by place |
| [Conference Board](https://conference-board.org/publications/ai-and-automation-risk-index) | Splits replacing workers from helping them | Data was still preliminary |

Most rely on one source, often the same Anthropic data. A weighted score with every source shown per job, next to the government's rating, is something we did not see elsewhere.

## How to change the weights

Edit `MEASURES` in `pipeline/exposure.py`, then run `npm run data`. The site shows the new weights by itself.

## How the checks were done

- Each source is used as a share of the job from 0 to 100. Using rank order instead gives nearly the same list (0.97).
- ILO scores were moved to US codes with the official BLS crosswalk. 750 of 756 jobs matched.
- Our Low, Moderate, High and Very high cut-offs (5, 13 and 22%) were picked to fit the BLS groups. They match for 86% of jobs and are never more than one group off.
- Indeed sectors were matched to jobs by hand.
