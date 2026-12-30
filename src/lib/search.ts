import type { Job, TitleMap } from '../data/types';
import { ALIASES, REPLIES } from './aliases';

export interface Match {
  /** What the person will recognise: the word they typed towards, or the official title. */
  label: string;
  index: number;
}

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.!?'’]/g, '')
    .replace(/[-/_,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** "I'm a nurse" and "the nurse" both mean "nurse". */
export const cleanQuery = (s: string) =>
  normalize(s)
    .replace(/^(i am|im|i work as|my job is)\s+/, '')
    .replace(/^(an?|the)\s+(?=\S)/, '');

interface Entry {
  label: string;
  key: string;
  index: number;
  /** Lower comes first when two entries match equally well. */
  tier: 0 | 1 | 2;
}

/** Edit distance with a ceiling, counting a swap of two neighbouring letters as one edit. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    if (Math.min(...row) > max) return max + 1;
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

export class JobSearch {
  private entries: Entry[] = [];
  private pull: number[];

  constructor(private jobs: Job[]) {
    const byId = new Map(jobs.map((j, i) => [j.id, i]));
    // Common jobs win ties: a word that fits both should open the one more people do.
    this.pull = jobs.map((j) => Math.log10((j.people ?? (j.openings ?? 100) * 10) + 1) * 0.15);
    for (const [word, id] of ALIASES) {
      const index = byId.get(id);
      if (index !== undefined) this.entries.push({ label: word, key: normalize(word), index, tier: 0 });
    }
    jobs.forEach((j, index) => this.entries.push({ label: j.title, key: normalize(j.title), index, tier: 1 }));
  }

  /** The long list of alternate titles arrives later, so typing works before it does. */
  addTitles(titles: TitleMap) {
    for (const [label, indexes] of Object.entries(titles)) {
      const key = normalize(label);
      for (const index of indexes) this.entries.push({ label, key, index, tier: 2 });
    }
  }

  reply(query: string): string | null {
    return REPLIES[cleanQuery(query)] ?? null;
  }

  find(query: string, limit = 6): Match[] {
    const q = cleanQuery(query);
    if (!q || REPLIES[q]) return [];
    let found = this.rank(q, limit);
    if (!found.length && q.length > 4 && q.endsWith('s')) found = this.rank(q.slice(0, -1), limit);
    return found.length ? found : this.fuzzy(q, limit);
  }

  private rank(q: string, limit: number): Match[] {
    const best = new Map<number, { label: string; cost: number }>();
    for (const e of this.entries) {
      const fit = matchCost(e.key, q);
      if (fit === null) continue;
      const cost = fit + e.tier * 0.9 + e.key.length * 0.004 - this.pull[e.index];
      const seen = best.get(e.index);
      if (!seen || cost < seen.cost) best.set(e.index, { label: e.label, cost });
    }
    return top(best, limit);
  }

  private fuzzy(q: string, limit: number): Match[] {
    if (q.length < 4) return [];
    const max = q.length > 7 ? 2 : 1;
    const best = new Map<number, { label: string; cost: number }>();
    for (const e of this.entries) {
      const d = distance(q, e.key, max);
      if (d > max) continue;
      const cost = d + e.tier * 0.4 - this.pull[e.index];
      const seen = best.get(e.index);
      if (!seen || cost < seen.cost) best.set(e.index, { label: e.label, cost });
    }
    return top(best, limit);
  }

  title(index: number) {
    return this.jobs[index].title;
  }
}

function matchCost(key: string, q: string): number | null {
  if (key === q) return -10;
  if (q.length > 4 && q.endsWith('s') && key === q.slice(0, -1)) return -9;
  if (key.startsWith(q)) return 1;
  if (key.includes(` ${q}`)) return 2;
  if (q.length > 3 && key.includes(q)) return 6;
  const words = q.split(' ');
  if (words.length > 1 && words.every((w) => key.startsWith(w) || key.includes(` ${w}`))) return 3;
  return null;
}

const top = (best: Map<number, { label: string; cost: number }>, limit: number): Match[] =>
  [...best]
    .sort((a, b) => a[1].cost - b[1].cost)
    .slice(0, limit)
    .map(([index, { label }]) => ({ index, label }));
