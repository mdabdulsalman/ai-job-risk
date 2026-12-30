# AI Job Risk

Type your job. See how much of it is exposed to AI, what robots can do, and what is still yours.

![A blocky worker whose missing cubes form the number 65%](public/preview.png)

756 US occupations, scored from published data. No backend, no accounts, no tracking.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
| :-- | :-- |
| `npm run check` | types, lint, unit tests, production build |
| `npm run e2e` | browser tests on desktop and phone, against the build |
| `npm run data` | rebuilds `public/data` from the raw sources |

Before the first `npm run e2e`, run `npx playwright install chromium` and `npm run build`.

## Publish it

The build is a plain static site and works from any folder. For GitHub Pages: open **Settings > Pages**, set the source to
**GitHub Actions**, and merge to `main`. `.github/workflows/deploy.yml` does the rest.

Optional settings, as repository variables or in `.env` (see `.env.example`):

| Variable | In the workflow | Use |
| :-- | :-- | :-- |
| `VITE_SITE_URL` | `SITE_URL` | public address, for share links and the preview picture |
| `VITE_GATE` | `GATE` | `link` asks for an X post link and a follow before results. Off by default |
| `VITE_X_HANDLE` | `X_HANDLE` | the account to follow. The gate stays off without it |

## Update the numbers

`npm run data` downloads the exposure and O*NET files and rebuilds `public/data`. It needs `pip install -r pipeline/requirements.txt`.

BLS blocks most scripts, so two of its files are kept in `pipeline/bls`. When a new edition is out, save these over them and
run the command again:

- <https://www.bls.gov/emp/ind-occ-matrix/occupation.xlsx>: pay, growth and openings
- <https://www.bls.gov/emp/ind-occ-matrix/ai-exposure-categories.xlsx>: AI exposure categories

## Read more

- [Product flows and requirements](docs/PRODUCT.md)
- [How the code fits together](docs/ARCHITECTURE.md)
- [Where the numbers come from](docs/DATA.md)
- [Why these sources and weights](docs/RESEARCH.md)

## Credits

AI exposure: Anthropic Economic Index (MIT), Microsoft "Working with AI" by Tomlinson and others (CC BY 4.0) and OpenAI "GPTs are GPTs"
by Eloundou and others (MIT). Robots: Anthropic "What work can robots do?" (CC BY 4.0). This site includes information from the
O*NET 31.1, 29.3 and 27.2 Databases by the U.S. Department of Labor, Employment and Training Administration (USDOL/ETA), used under the
CC BY 4.0 license. O*NET® is a trademark of USDOL/ETA. This project has modified some of this information. USDOL/ETA has not approved,
endorsed, or tested these modifications. Pay, projections and AI exposure categories: US Bureau of Labor Statistics. Typeface: Archivo (OFL).

The product idea and flows follow [willaitakemyjob.tech](https://willaitakemyjob.tech/). The code, design, 3D models, wording and data
pipeline here were written from scratch.
