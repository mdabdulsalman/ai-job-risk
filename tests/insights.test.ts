import { describe, expect, it } from 'vitest';
import {
  exposure, headline, level, nextMoves, outlook, payAndDemand, plan, riskiest, safest, shareText, splitTasks, subline,
} from '../src/lib/insights';
import { index, jobs, tasks } from './fixtures';

const by = (title: string) => jobs.find((j) => j.title.startsWith(title))!;
const { meta } = index;

describe('exposure', () => {
  it('takes the larger share, never the sum', () => {
    expect(exposure(by('Computer'))).toEqual({ value: 75, taker: 'ai' });
    expect(exposure(by('Heavy'))).toEqual({ value: 62, taker: 'robot' });
  });
  it('treats anything that rounds to zero as nobody', () => expect(exposure(by('Roofers')).taker).toBe('none'));
  it('names its levels', () => expect([0.4, 5, 10, 45, 75].map(level)).toEqual(['None', 'Low', 'Some', 'High', 'Very high']));
});

describe('lists', () => {
  it('ranks by risk and skips catch-all codes', () => {
    expect(riskiest(jobs).slice(0, 2).map((j) => j.title)).toEqual(['Computer Programmers', 'Heavy and Tractor-Trailer Truck Drivers']);
    expect(riskiest(jobs).some((j) => j.title.includes('All Other'))).toBe(false);
  });
  it('orders safe jobs by pay', () => expect(safest(jobs).map((j) => j.title)).toEqual(['Dentists, General', 'Electricians', 'Roofers']));
  it('splits where-to-go by degree', () => {
    expect(nextMoves(jobs, meta, false).map((j) => j.title)).toEqual(['Electricians', 'Roofers']);
    expect(nextMoves(jobs, meta, true).map((j) => j.title)).toEqual(['Registered Nurses', 'Dentists, General']);
  });
});

describe('tasks', () => {
  it('counts a task as going from 10% AI use, or when a robot does it', () => {
    const { going, yours } = splitTasks(tasks);
    expect(going.map((t) => t.short)).toEqual(['Write reports', 'Move pallets', 'Answer email']);
    expect(yours.map((t) => t.short)).toEqual(['Lead the team', 'Meet clients']);
  });
});

describe('wording', () => {
  it('matches the taker', () => {
    expect(headline(by('Computer'))).toContain('done with AI');
    expect(headline(by('Heavy'))).toContain('robots');
    expect(headline(by('Electricians'))).toContain('Nothing is taking it');
  });
  it('puts a price on the share', () => expect(subline(by('Computer'), meta)).toContain('$75,000 of the $100,000 median salary in 2025'));
  it('survives missing pay', () => {
    expect(subline(by('Actors'), meta)).not.toContain('$');
    expect(payAndDemand(by('Actors'), meta)).toEqual(['Demand until 2035: about flat.']);
  });
  it('mentions robots that need their own cell', () =>
    expect(subline(by('Roofers'), meta)).toContain('could do 30%, but only in places built for them'));
  it('describes demand', () => {
    expect(outlook(by('Computer'), meta)).toBe('shrinking by 6%');
    expect(outlook(by('Software'), meta)).toBe('growing 15%, faster than average');
  });
  it('writes the post in the first person', () => {
    expect(shareText(by('Computer'), 'Coder')).toBe('AI is already doing 75% of my job (Coder). What about yours?');
    expect(shareText(by('Electricians'), 'Electrician')).toMatch(/^Neither AI nor robots/);
  });
});

describe('plan', () => {
  it('leads with the most exposed task and a plan B', () => {
    const steps = plan(by('Computer'), jobs, tasks);
    expect(steps[0].text).toContain('write reports');
    expect(steps[2]).toMatchObject({ title: 'Keep a plan B', job: 1 });
  });
  it('falls back when nothing is exposed and nothing is safer', () => {
    const steps = plan(by('Actors'), jobs, []);
    expect(steps.map((s) => s.title)).toEqual(['Give AI the paperwork', 'Be known for this', 'Ask for more money']);
  });
});
