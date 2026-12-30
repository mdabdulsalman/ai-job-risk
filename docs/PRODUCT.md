# Product flows

**Who it is for:** educated professionals and graduates who are looking for work or thinking about a move. When a default has to be picked,
pick the one that suits them.

The reference is willaitakemyjob.tech, studied on 30 December 2026. This page lists every flow found there and how it works here.

## Flows

| # | Flow | Steps | Here |
| :-- | :-- | :-- | :-- |
| 1 | Search | Type a job, see up to six suggestions, press Enter or Check | Same. Also arrow keys, swapped letters, words in any order |
| 2 | Not a job | Type "student" or nonsense | A short answer in place of the suggestions |
| 3 | One tap | Press one of eight popular jobs | Same |
| 4 | Reveal | The crowd falls apart, a worker appears, and their missing share becomes the number | Same idea. The worker's clothes match the occupation group |
| 5 | Glance | Tasks gone, tasks left, safer jobs that pay more | Same |
| 6 | Full report | Facts, plan, both task lists, human strengths, pay and demand, safer jobs | Same |
| 7 | Compare | Type a second job, see both side by side, better values in green | Same |
| 8 | Highest risk | Top 30 by the larger of AI and robots | Same |
| 9 | Safest | Top 30 at 0%, best paid first | Degree jobs only, under 13% |
| 10 | Where to go | Two tabs: with and without a degree | Same, and it opens on "With a degree" |
| 11 | Share | A 1200 x 675 picture. Share sheet on phones, copy and open X on computers, or save | Same, and a copy link button |
| 12 | Gate | Paste an X post link, then follow an account, before any result | Built, off by default. Needs your own X account |
| 13 | Turn the worker | Drag sideways | Same |

## Added

- Every result has its own address (`?job=registered-nurses`), so links, back and forward work.
- "How the numbers work" explains each figure, and every report shows the studies behind its AI number.
- Everything works by keyboard and screen reader, and without motion for people who turn it off.
- Without WebGL the number is shown as plain text.

## Rules behind the numbers

- **Headline:** the larger of the AI share and the robot share. They overlap, so they are not added.
- **Task is going:** AI is seen on at least 10% of it, or a robot does it outside a purpose-built cell.
- **Safer job:** related in O*NET, exposed at least a fifth less, and better paid.
- **AI share:** a weighted mix of three studies. See [RESEARCH.md](RESEARCH.md).
- **Left out of lists and suggestions:** 337 jobs in factory, construction, repair, driving, farming, cleaning, delivery, food, personal
  service, security, and cashier work. Search still finds them. The list is in `pipeline/listing.py`.
- **Safest jobs:** need a degree, and under 13% exposed.
- **Where to go:** under 25% exposed for jobs that need a degree, 15% for the rest, paid above the US median, and hiring faster than average.
- **Outlook score:** half safety, a quarter pay, a quarter growth. A missing figure counts as average.

## Not included

- Jobs outside the US list. "Project manager", for example, has no scored entry in the source, so search offers the nearest ones.
- A backend, accounts or analytics. The reference has none either.
