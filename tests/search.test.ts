import { describe, expect, it } from 'vitest';
import { ALIASES, REPLIES } from '../src/lib/aliases';
import { JobSearch, cleanQuery, distance } from '../src/lib/search';
import { jobs } from './fixtures';

const search = new JobSearch(jobs);
search.addTitles({ 'Wireman': [4], 'Charge Nurse': [2], 'Applications Programmer': [0, 1] });
const first = (q: string) => {
  const m = search.find(q)[0];
  return m && jobs[m.index].title;
};

describe('cleanQuery', () => {
  it.each([
    ["I'm a nurse", 'nurse'],
    ['I am an Actor.', 'actor'],
    ['  the   lawyer ', 'lawyer'],
    ['Café-owner', 'cafe owner'],
    ['a', 'a'],
  ])('%s -> %s', (raw, clean) => expect(cleanQuery(raw)).toBe(clean));
});

describe('distance', () => {
  it('counts edits and swaps', () => {
    expect(distance('nurse', 'nurse', 2)).toBe(0);
    expect(distance('nruse', 'nurse', 2)).toBe(1);
    expect(distance('nurs', 'nurse', 2)).toBe(1);
  });
  it('gives up past the limit', () => expect(distance('nurse', 'plumber', 2)).toBe(3));
});

describe('JobSearch', () => {
  it('knows everyday words', () => {
    expect(first('programmer')).toBe('Computer Programmers');
    expect(first('RN')).toBe('Registered Nurses');
    expect(first('trucker')).toBe('Heavy and Tractor-Trailer Truck Drivers');
  });
  it('keeps the word the person used as the label', () => expect(search.find('teacher')[0].label).toBe('Teacher'));
  it('finds official and alternate titles', () => {
    expect(first('registered nur')).toBe('Registered Nurses');
    expect(first('wireman')).toBe('Electricians');
  });
  it('matches words in any order', () => expect(first('drivers truck')).toBe('Heavy and Tractor-Trailer Truck Drivers'));
  it('forgives typos and plurals', () => {
    expect(first('electrican')).toBe('Electricians');
    expect(first('truckers')).toBe('Heavy and Tractor-Trailer Truck Drivers');
  });
  it('lists each job once, six at most', () => {
    const found = search.find('e');
    expect(new Set(found.map((m) => m.index)).size).toBe(found.length);
    expect(found.length).toBeLessThanOrEqual(6);
  });
  it('returns nothing for blanks and nonsense', () => {
    expect(search.find('   ')).toEqual([]);
    expect(search.find('zzzzqqq')).toEqual([]);
  });
  it('answers words that are not jobs instead of guessing', () => {
    expect(search.find('student')).toEqual([]);
    expect(search.reply("I'm a student")).toBe(REPLIES.student);
    expect(search.reply('nurse')).toBeNull();
  });
});

describe('alias list', () => {
  it('has no word pointing at two jobs', () => {
    const words = ALIASES.map(([w]) => w.toLowerCase());
    expect(words.filter((w, i) => words.indexOf(w) !== i)).toEqual([]);
  });
});
