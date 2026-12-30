import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { POPULAR } from '../src/config';
import type { JobIndex, Task, TitleMap } from '../src/data/types';
import { ALIASES } from '../src/lib/aliases';
import { exposure, level, nextMoves, riskiest, safest, splitTasks } from '../src/lib/insights';
import { JobSearch } from '../src/lib/search';

const read = <T>(path: string): T => JSON.parse(readFileSync(`public/data/${path}`, 'utf8'));
const { jobs, meta } = read<JobIndex>('jobs.json');
const titles = read<TitleMap>('titles.json');
const tasks: Record<string, Task[]> = Object.assign({}, ...readdirSync('public/data/tasks').map((f) => read(`tasks/${f}`)));
const search = new JobSearch(jobs);
search.addTitles(titles);

describe('published data', () => {
  it('has every job once, with values in range', () => {
    expect(jobs.length).toBeGreaterThan(700);
    expect(new Set(jobs.map((j) => j.slug)).size).toBe(jobs.length);
    for (const j of jobs) {
      for (const v of [j.ai, j.robot, j.robotBuilt]) expect(v >= 0 && v <= 100, j.title).toBe(true);
      expect(j.robotBuilt, j.title).toBeGreaterThanOrEqual(j.robot);
      expect(j.score >= 0 && j.score <= 10, j.title).toBe(true);
    }
  });
  it('mixes the measures by their weights', () => {
    expect(meta.measures.reduce((sum, m) => sum + m.weight, 0)).toBeCloseTo(1);
    for (const j of jobs) {
      if (j.measures.includes(null)) continue;
      const mix = j.measures.reduce<number>((sum, v, i) => sum + v! * meta.measures[i].weight, 0);
      expect(Math.abs(mix - j.ai), j.title).toBeLessThan(0.11);
    }
  });
  it('lands near the BLS category', () => {
    const order = ['Low', 'Moderate', 'High', 'Very high'];
    const rated = jobs.filter((j) => j.rating);
    const gaps = rated.map((j) => Math.abs(order.indexOf(level(j.ai)) - order.indexOf(j.rating!)));
    expect(Math.max(...gaps)).toBeLessThanOrEqual(1);
    expect(gaps.filter((g) => g === 0).length / rated.length).toBeGreaterThan(0.8);
  });
  it('has tasks for every job', () => expect(jobs.filter((j) => !tasks[j.id]?.length)).toEqual([]));
  it('only offers safer jobs that are safer and pay more', () => {
    for (const j of jobs)
      for (const i of j.safer) {
        expect(exposure(jobs[i]).value, `${j.title} -> ${jobs[i].title}`).toBeLessThan(exposure(j).value);
        expect(jobs[i].pay!).toBeGreaterThan(j.pay!);
      }
  });
  it('fills every list', () => {
    for (const list of [riskiest(jobs), safest(jobs), nextMoves(jobs, meta, false), nextMoves(jobs, meta, true)])
      expect(list.length).toBeGreaterThanOrEqual(10);
  });
  it('offers degree jobs beyond medicine', () => {
    expect(safest(jobs).every((j) => j.degree)).toBe(true);
    const medical = nextMoves(jobs, meta, true).filter((j) => j.id.startsWith('29-'));
    expect(medical.length).toBeLessThan(15);
  });
  it('keeps unlisted jobs out of lists, suggestions and examples', () => {
    expect(jobs.filter((j) => !j.listed)).toHaveLength(337);
    for (const list of [riskiest(jobs), safest(jobs), nextMoves(jobs, meta, false), nextMoves(jobs, meta, true)])
      expect(list.every((j) => j.listed)).toBe(true);
    expect(jobs.flatMap((j) => j.safer).every((i) => jobs[i].listed)).toBe(true);
    expect(POPULAR.every(([, id]) => jobs.find((j) => j.id === id)?.listed)).toBe(true);
  });
  it('knows every alias and example job', () => {
    const ids = new Set(jobs.map((j) => j.id));
    expect([...ALIASES, ...POPULAR].filter(([, id]) => !ids.has(id))).toEqual([]);
  });
  it('keeps list wording readable', () => {
    for (const t of Object.values(tasks).flat()) expect(t.short, t.full).not.toMatch(/(,| and| or| to| the| of)$/);
  });
  it('shows some work left in the riskiest desk job', () =>
    expect(splitTasks(tasks['15-1251']).yours.length).toBeGreaterThan(3));
});

describe('search on published data', () => {
  it.each([
    ['nurse', 'Registered Nurses'],
    ['software engineer', 'Software Developers'],
    ['truck driver', 'Heavy and Tractor-Trailer Truck Drivers'],
    ['uber driver', 'Taxi Drivers'],
    ['electrician', 'Electricians'],
    ['cashier', 'Cashiers'],
    ['marketer', 'Market Research Analysts and Marketing Specialists'],
    ['customer support', 'Customer Service Representatives'],
    ['barista', 'Fast Food and Counter Workers'],
    ['product manager', 'Marketing Managers'],
    ['plumbr', 'Plumbers, Pipefitters, and Steamfitters'],
    ['teachers', 'Elementary School Teachers, Except Special Education'],
    ['lawyer', 'Lawyers'],
    ['CEO', 'Chief Executives'],
  ])('%s -> %s', (query, title) => expect(jobs[search.find(query)[0].index].title).toBe(title));
  it('answers fast enough to run on every key press', () => {
    const start = performance.now();
    for (const q of ['s', 'sof', 'software', 'nurse', 'zzzzqq']) search.find(q);
    expect((performance.now() - start) / 5).toBeLessThan(120);
  });
});
