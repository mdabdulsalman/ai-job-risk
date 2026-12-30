import { describe, expect, it } from 'vitest';
import { planYear } from '../src/config';
import { isPostLink } from '../src/lib/gate';
import { readJob } from '../src/lib/url';
import { jobs } from './fixtures';

describe('planYear', () => {
  it('turns to next year in July', () => {
    expect(planYear(new Date(2026, 5, 30))).toBe(2026);
    expect(planYear(new Date(2026, 6, 1))).toBe(2027);
  });
});

describe('isPostLink', () => {
  it.each(['https://x.com/a/status/12', 'x.com/a/status/12?s=20', 'https://mobile.twitter.com/a/status/9', 'https://x.com/i/web/status/9'])(
    'accepts %s',
    (v) => expect(isPostLink(v)).toBe(true),
  );
  it.each(['', 'https://x.com/a', 'https://example.com/a/status/12', 'https://notx.com/a/status/1'])('refuses %s', (v) =>
    expect(isPostLink(v)).toBe(false),
  );
});

describe('readJob', () => {
  it('finds a job by its link', () => {
    expect(readJob(jobs, '?job=electricians')).toBe(4);
    expect(readJob(jobs, '?job=nope')).toBe(-1);
    expect(readJob(jobs, '')).toBe(-1);
  });
});
