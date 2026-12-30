import { describe, expect, it } from 'vitest';
import { OUTFITS, buildWorker, outfitFor, shrink } from '../src/scene/voxels';

describe('worker', () => {
  it.each(OUTFITS)('%s stands on the floor, inside the frame', (outfit) => {
    const v = buildWorker(outfit, 11);
    expect(v.count).toBeGreaterThan(8000);
    for (let i = 0; i < v.count; i++) {
      expect(v.pos[i * 3 + 1]).toBeGreaterThan(0);
      expect(v.pos[i * 3 + 1]).toBeLessThan(80);
      expect(Math.abs(v.pos[i * 3])).toBeLessThan(24);
    }
  });
  it('is the same every time for the same job', () => expect(buildWorker('chef', 5)).toEqual(buildWorker('chef', 5)));
  it('dresses for the occupation group', () => {
    expect(outfitFor('47-2111')).toBe('hardhat');
    expect(outfitFor('99-0000')).toBe('hoodie');
  });
  it('shrinks to a much smaller crowd version', () => {
    const v = buildWorker('suit', 3);
    const small = shrink(v, 4);
    expect(small.count).toBeLessThan(v.count / 30);
    expect(small.count).toBeGreaterThan(80);
  });
});
