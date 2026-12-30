# Architecture

A static single page app: Vite, React, TypeScript, three.js. Data is built ahead of time into JSON files.

```
pipeline/            Python. Raw sources in, public/data out
  exposure.py        the three AI measures and their weights
  bls/               two BLS workbooks, saved by hand
public/data/
  jobs.json          every job and its numbers. Loaded first
  titles.json        40,000 other job titles. Loaded after, in the background
  tasks/<group>.json task lists, one file per occupation group. Loaded with a result
src/
  App.tsx            which screen and which dialog is open, and the address bar
  config.ts          settings and the popular jobs
  data/              types and loading
  lib/               no React: search, wording, lists, sharing, gate
  components/        screens and dialogs
  scene/             no React: the 3D worker, the number and the crowd
```

## The 3D scenes

- `voxels.ts` draws a worker out of boxes, about 17,000 cubes, in one of 15 outfits. There are no model files.
- `figure.ts` gives each cube two places: one in the worker and one in the number. A single `uT` value moves them in the vertex shader. Exactly
  the exposed share of the cubes leaves. For 0%, spare green cubes build the number and the worker stays whole.
- `glyphs.ts` picks the finest grid for the digits that the available cubes can fill.
- `crowd.ts` draws 182 small workers in one call. Each one's state is eased on the CPU and sent as a uniform.
- Shadows are the same cubes flattened onto the floor, which is cheaper than a shadow map.
- The scenes load after the page, so typing works before they arrive. The result scene only draws when something changes.

## Tests

| Where | Covers |
| :-- | :-- |
| `tests/` | search, wording, lists, the worker, the whole app in jsdom, and the published data |
| `pipeline/test_*.py` | shortening, pay parsing, scoring |
| `e2e/` | the main flows in Chromium, desktop and phone |

CI runs all of them on pull requests and on `main`.
