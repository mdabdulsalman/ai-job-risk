import type { Job, JobIndex, Task } from '../../src/data/types';

/** Made-up numbers, chosen to hit every branch. Real data lives in public/data. */
const job = (id: string, title: string, over: Partial<Job> = {}): Job => ({
  id,
  title,
  listed: true,
  slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  ai: 0,
  measures: [0, 0, 0],
  agreement: 'close',
  rating: 'Low',
  robot: 0,
  pay: 50_000,
  people: 100_000,
  growth: 5,
  openings: 10_000,
  robotBuilt: 0,
  degree: false,
  score: 5,
  strengths: [['Making the call', 85], ['Building trust', 66], ['Coaching others', 51], ['Selling ideas', 30]],
  safer: [],
  ...over,
});

export const jobs: Job[] = [
  job('15-1251', 'Computer Programmers', { ai: 75, measures: [90, 40, 80], agreement: 'split', rating: 'Very high', pay: 100_000, growth: -6, openings: 5_000, degree: true, safer: [1, 2] }),
  job('15-1252', 'Software Developers', { ai: 30, pay: 130_000, people: 1_600_000, growth: 15, openings: 115_000, degree: true }),
  job('29-1141', 'Registered Nurses', { ai: 6, pay: 95_000, people: 3_300_000, growth: 5, openings: 190_000, degree: true }),
  job('53-3032', 'Heavy and Tractor-Trailer Truck Drivers', { ai: 0.4, robot: 62, pay: 57_000, people: 2_000_000, growth: 4 }),
  job('47-2111', 'Electricians', { ai: 0, robot: 0, pay: 62_000, people: 800_000, growth: 9, openings: 80_000 }),
  job('47-2181', 'Roofers', { listed: false, ai: 0, robot: 0.3, robotBuilt: 30, pay: 51_000, growth: 6, openings: 12_000 }),
  job('27-2011', 'Actors', { ai: 2, pay: null, growth: 0.4, openings: null, strengths: [] }),
  job('17-2199', 'Engineers, All Other', { ai: 90, pay: 110_000, growth: 9, degree: true }),
  job('25-2021', 'Elementary School Teachers, Except Special Education', { ai: 12, pay: 63_000, degree: true, growth: -2 }),
  job('13-2011', 'Accountants and Auditors', { ai: 28, pay: 81_000, degree: true }),
  job('29-1021', 'Dentists, General', { ai: 0.2, pay: 170_000, growth: 4.5, openings: 4_000, degree: true }),
];

export const index: JobIndex = {
  meta: {
    built: '2026-01-01',
    payYear: 2025,
    medianPay: 50_000,
    averageGrowth: 3,
    projectionEnd: 2035,
    measures: [
      { name: 'Study A', detail: 'use', url: 'https://example.com/a', kind: 'use', weight: 0.5 },
      { name: 'Study B', detail: 'use', url: 'https://example.com/b', kind: 'use', weight: 0.25 },
      { name: 'Study C', detail: 'potential', url: 'https://example.com/c', kind: 'potential', weight: 0.25 },
    ],
    sources: [{ name: 'Test source', detail: 'made up', url: 'https://example.com/' }],
  },
  jobs,
};

export const tasks: Task[] = [
  { short: 'Write reports', ai: 80, robot: false },
  { short: 'Move pallets', ai: 0, robot: true },
  { short: 'Answer email', ai: 12, robot: false },
  { short: 'Lead the team', ai: 9.9, robot: false },
  { short: 'Meet clients', full: 'Meet clients in person to agree on goals', ai: 0, robot: false },
];
