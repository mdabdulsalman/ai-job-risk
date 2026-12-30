import { describe, expect, it } from 'vitest';
import {
  exposure, headline, headlineTasks, level, nextMoves, outlook, payAndDemand, plan, promising, riskiest, safest, shareText, splitTasks, subline,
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
  it('names its levels', () => expect([0, 4.9, 5, 13, 22].map(level)).toEqual(['Low', 'Low', 'Moderate', 'High', 'Very high']));
});

describe('lists', () => {
  it('ranks by risk and skips catch-all codes', () => {
    expect(riskiest(jobs).slice(0, 2).map((j) => j.title)).toEqual(['Computer Programmers', 'Heavy and Tractor-Trailer Truck Drivers']);
    expect(riskiest(jobs).some((j) => j.title.includes('All Other'))).toBe(false);
  });
  it('leaves out unlisted jobs', () => {
    for (const list of [riskiest(jobs), safest(jobs), nextMoves(jobs, meta, false)])
      expect(list.some((j) => j.title === 'Roofers')).toBe(false);
  });
  it('gives degree jobs a higher limit', () => expect([promising(true), promising(false)]).toEqual([25, 15]));
  it('keeps to degree jobs, best paid first', () => expect(safest(jobs).map((j) => j.title)).toEqual(['Dentists, General', 'Registered Nurses', 'Elementary School Teachers, Except Special Education']));
  it('splits where-to-go by degree', () => {
    expect(nextMoves(jobs, meta, false).map((j) => j.title)).toEqual(['Electricians']);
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

describe('headline tasks', () => {
  it('lists only what the number is about', () => {
    expect(headlineTasks(tasks, 'ai').map((t) => t.short)).toEqual(['Write reports', 'Answer email']);
    expect(headlineTasks(tasks, 'robot').map((t) => t.short)).toEqual(['Move pallets']);
  });
});

describe('wording', () => {
  it('matches the taker', () => {
    expect(headline(by('Computer'))).toContain('exposed to AI');
    expect(headline(by('Heavy'))).toContain('robots');
    expect(headline(by('Electricians'))).toContain('Nothing is close to taking it');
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
    expect(shareText(by('Computer'), 'Coder')).toBe('75% of my job is exposed to AI (Coder). What about yours?');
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
  it('does not call an exposed job out of reach', () => {
    expect(plan(by('Accountants'), jobs, [])[0].title).toBe('Get ahead with AI');
  });
});
