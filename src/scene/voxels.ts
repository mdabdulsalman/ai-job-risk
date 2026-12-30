/** Builds the blocky worker. Everything is drawn from boxes, so there is no model file to download. */

export interface Voxels {
  count: number;
  /** x, y, z per cube. x is centred, y starts at the floor, +z faces the viewer. */
  pos: Float32Array;
  /** Packed 0xRRGGBB per cube. */
  color: Uint32Array;
}

export type Outfit =
  | 'suit' | 'hoodie' | 'cardigan' | 'artist' | 'scrubs' | 'uniform' | 'chef' | 'apron'
  | 'headset' | 'farmer' | 'hardhat' | 'mechanic' | 'factory' | 'driver' | 'gardener';

export const OUTFITS: Outfit[] = [
  'suit', 'hoodie', 'cardigan', 'artist', 'scrubs', 'uniform', 'chef', 'apron',
  'headset', 'farmer', 'hardhat', 'mechanic', 'factory', 'driver', 'gardener',
];

const BY_GROUP: Record<string, Outfit> = {
  '11': 'suit', '13': 'suit', '15': 'hoodie', '17': 'hoodie', '19': 'scrubs', '21': 'cardigan', '23': 'suit',
  '25': 'cardigan', '27': 'artist', '29': 'scrubs', '31': 'scrubs', '33': 'uniform', '35': 'chef', '37': 'gardener',
  '39': 'apron', '41': 'apron', '43': 'headset', '45': 'farmer', '47': 'hardhat', '49': 'mechanic', '51': 'factory',
  '53': 'driver',
};

/** The worker wears what people in that occupation group wear. */
export const outfitFor = (soc: string): Outfit => BY_GROUP[soc.slice(0, 2)] ?? 'hoodie';

const SKIN = [0xf0c3a0, 0xd99a6c, 0xa9683f, 0x7a4a2c, 0xe8b088];
const HAIR = [0x2a1c18, 0x5a3622, 0xb8792f, 0x1c1a22, 0x8a8f99, 0x8c3b1f];
const WHITE = 0xf7f9fb;
const DARK = 0x1a2433;

type Fill = (x: number, y: number, z: number, w: number, h: number, d: number, color: number) => void;

// Room for the tallest hat and the widest prop. Cells hold colour + 1, so 0 means empty.
const NX = 48;
const NY = 80;
const NZ = 40;
const cell = (x: number, y: number, z: number) => x + NX / 2 + NX * (z + NZ / 2 + NZ * y);

export function buildWorker(outfit: Outfit, seed: number): Voxels {
  const grid = new Uint32Array(NX * NY * NZ);
  const box: Fill = (x, y, z, w, h, d, color) => {
    for (let j = y; j < y + h; j++)
      for (let k = z; k < z + d; k++) grid.fill(color + 1, cell(x, j, k), cell(x + w, j, k));
  };
  const cut: (x: number, y: number, z: number, w: number, h: number, d: number) => void = (x, y, z, w, h, d) => {
    for (let j = y; j < y + h; j++)
      for (let k = z; k < z + d; k++) grid.fill(0, cell(x, j, k), cell(x + w, j, k));
  };
  const skin = SKIN[seed % SKIN.length];
  const hair = HAIR[Math.floor(seed / 5) % HAIR.length];
  const long = Math.floor(seed / 3) % 2 === 1;
  const shade = (c: number, f: number) =>
    (Math.min(255, ((c >> 16) & 255) * f) << 16) | (Math.min(255, ((c >> 8) & 255) * f) << 8) | Math.min(255, (c & 255) * f);

  const wear = WARDROBE[outfit];

  // shoes and legs
  for (const x of [-10, 1]) {
    box(x, 0, -6, 9, 4, 14, wear.shoes);
    box(x, 0, -6, 9, 1, 14, shade(wear.shoes, 1.5));
    box(x, 4, -5, 9, 18, 10, wear.legs);
  }
  // torso with soft shoulders
  box(-11, 22, -6, 22, 21, 12, wear.top);
  cut(-11, 42, -6, 2, 1, 12);
  cut(9, 42, -6, 2, 1, 12);
  // arms and hands
  for (const x of [-18, 11]) {
    box(x, 23, -4, 7, 18, 8, wear.sleeve ?? wear.top);
    box(x, 19, -4, 7, 4, 8, skin);
    if (wear.short) box(x, 23, -4, 7, 9, 8, skin);
  }
  // neck and head
  box(-4, 43, -4, 8, 2, 8, skin);
  box(-10, 45, -9, 20, 18, 18, skin);
  for (const x of [-10, 9]) for (const z of [-9, 8]) cut(x, 45, z, 1, 18, 1);
  cut(-10, 45, -9, 1, 1, 18);
  cut(9, 45, -9, 1, 1, 18);
  // hair: a cap over the skull, longer at the back for some
  box(-11, 61, -10, 22, 4, 19, hair);
  box(-11, long ? 44 : 53, -10, 22, long ? 18 : 9, 7, hair);
  box(-11, 57, -4, 1, 5, 8, hair);
  box(10, 57, -4, 1, 5, 8, hair);
  box(-9, 60, 9, seed % 2 ? 14 : 18, 2, 1, hair);
  for (const x of [-11, 10]) cut(x, 64, -10, 1, 1, 19);
  // ears
  box(-11, 52, -1, 1, 4, 3, shade(skin, 0.92));
  box(10, 52, -1, 1, 4, 3, shade(skin, 0.92));
  // face
  for (const x of [-7, 4]) {
    box(x, 52, 8, 3, 4, 1, WHITE);
    box(x + 1, 52, 8, 2, 4, 1, DARK);
    box(x, 58, 8, 4, 1, 1, shade(hair, 0.8));
  }
  box(-1, 50, 9, 2, 3, 1, shade(skin, 0.93));
  box(-3, 47, 8, 6, 1, 1, shade(skin, 0.6));

  wear.extras(box, cut);

  const count = grid.reduce((sum, c) => sum + (c ? 1 : 0), 0);
  const pos = new Float32Array(count * 3);
  const color = new Uint32Array(count);
  let n = 0;
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i]) continue;
    pos[n * 3] = (i % NX) - NX / 2 + 0.5;
    pos[n * 3 + 1] = Math.floor(i / (NX * NZ)) + 0.5;
    pos[n * 3 + 2] = (Math.floor(i / NX) % NZ) - NZ / 2 + 0.5;
    color[n++] = grid[i] - 1;
  }
  return { count, pos, color };
}

interface Wear {
  top: number;
  legs: number;
  shoes: number;
  sleeve?: number;
  short?: boolean;
  extras: (box: Fill, cut: (x: number, y: number, z: number, w: number, h: number, d: number) => void) => void;
}

const YELLOW = 0xffcb2e;

const cap = (box: Fill, color: number, brim = color) => {
  box(-11, 60, -10, 22, 6, 20, color);
  box(-9, 66, -8, 18, 1, 16, color);
  box(-10, 60, 10, 20, 1, 6, brim);
};
/** Straps and a bib over whatever is underneath. */
const bib = (box: Fill, color: number, bottom: number) => {
  box(-8, bottom, 6, 16, 36 - bottom, 1, color);
  box(-7, 36, 6, 3, 7, 1, color);
  box(4, 36, 6, 3, 7, 1, color);
};

const WARDROBE: Record<Outfit, Wear> = {
  suit: {
    top: 0x24405f, legs: 0x1d3149, shoes: 0x1a1d26,
    extras: (box) => {
      box(-4, 28, 5, 8, 15, 1, WHITE);
      box(-1, 27, 6, 2, 15, 1, 0xd2402a);
      box(-5, 34, 6, 2, 9, 1, 0x1a2f47);
      box(3, 34, 6, 2, 9, 1, 0x1a2f47);
      // briefcase in the hand
      box(9, 8, -7, 5, 11, 15, 0x7a4c2a);
      box(9, 13, 8, 5, 2, 1, YELLOW);
    },
  },
  hoodie: {
    top: 0x3a7ca5, legs: 0x2b3a52, shoes: WHITE,
    extras: (box) => {
      box(-10, 40, -8, 20, 5, 4, 0x2f678a);
      box(-8, 24, 6, 16, 7, 1, 0x2f678a);
      box(-3, 35, 6, 1, 6, 1, WHITE);
      box(2, 35, 6, 1, 6, 1, WHITE);
      // glasses
      for (const x of [-9, 2]) {
        box(x, 56, 9, 7, 1, 1, DARK);
        box(x, 51, 9, 7, 1, 1, DARK);
        box(x, 51, 9, 1, 6, 1, DARK);
        box(x + 6, 51, 9, 1, 6, 1, DARK);
      }
      box(-2, 55, 9, 4, 1, 1, DARK);
    },
  },
  cardigan: {
    top: 0xb5533c, legs: 0x4d5a6b, shoes: 0x5a3622,
    extras: (box) => {
      box(-3, 23, 5, 6, 20, 1, 0xf3e3c3);
      box(-4, 23, 6, 1, 19, 1, 0x8e3d2a);
      box(3, 23, 6, 1, 19, 1, 0x8e3d2a);
      // a book under the arm
      box(-20, 17, -5, 4, 13, 12, 0x0b7353);
      box(-19, 18, 7, 2, 11, 1, WHITE);
    },
  },
  artist: {
    top: WHITE, legs: 0x23262f, shoes: 0xd2402a,
    extras: (box) => {
      for (let y = 24; y < 42; y += 4) {
        box(-11, y, -6, 22, 2, 12, 0x24405f);
        box(-18, y, -4, 7, 2, 8, 0x24405f);
        box(11, y, -4, 7, 2, 8, 0x24405f);
      }
      // beret
      box(-13, 63, -11, 25, 4, 21, 0xd2402a);
      box(-11, 67, -9, 20, 1, 17, 0xd2402a);
      box(-2, 68, -2, 2, 2, 2, 0xd2402a);
    },
  },
  scrubs: {
    top: 0x3fa796, legs: 0x3fa796, shoes: WHITE, short: true,
    extras: (box) => {
      box(-3, 38, 5, 6, 5, 1, 0xf0c3a0);
      // stethoscope
      box(-6, 33, 6, 2, 10, 1, DARK);
      box(4, 30, 6, 2, 13, 1, DARK);
      box(3, 27, 6, 4, 4, 2, 0xc3ccd6);
      box(-8, 29, 6, 5, 3, 1, WHITE);
    },
  },
  uniform: {
    top: 0x2b4470, legs: 0x1d2b45, shoes: 0x14171f,
    extras: (box) => {
      cap(box, 0x1d2b45, 0x14171f);
      box(-2, 62, 10, 4, 3, 1, YELLOW);
      box(4, 34, 6, 4, 5, 1, YELLOW);
      box(-11, 22, -6, 22, 3, 13, 0x14171f);
      box(-2, 22, 7, 4, 3, 1, YELLOW);
    },
  },
  chef: {
    top: WHITE, legs: 0x3d4757, shoes: 0x1a1d26,
    extras: (box) => {
      box(-6, 41, -6, 12, 3, 13, 0xd2402a);
      for (const y of [26, 31, 36]) {
        box(-5, y, 6, 2, 2, 1, DARK);
        box(3, y, 6, 2, 2, 1, DARK);
      }
      box(-10, 62, -9, 20, 6, 19, WHITE);
      box(-12, 68, -11, 24, 7, 23, WHITE);
      box(-10, 75, -9, 20, 2, 19, 0xe9eef3);
    },
  },
  apron: {
    top: 0xf2f4f7, legs: 0x3c4b61, shoes: 0x5a3622,
    extras: (box) => {
      bib(box, 0x0b7353, 14);
      box(-8, 14, 5, 16, 9, 1, 0x0b7353);
      box(2, 31, 7, 5, 3, 1, YELLOW);
    },
  },
  headset: {
    top: 0xdfe8f0, legs: 0x39465a, shoes: 0x1a1d26,
    extras: (box) => {
      box(-1, 28, 6, 2, 13, 1, 0x3a7ca5);
      box(-12, 64, -2, 24, 2, 4, DARK);
      box(-13, 50, -4, 2, 15, 7, DARK);
      box(11, 50, -4, 2, 15, 7, DARK);
      box(-12, 48, 3, 1, 2, 8, DARK);
      box(-12, 47, 10, 6, 2, 1, DARK);
    },
  },
  farmer: {
    top: 0xc2452d, legs: 0x3d6594, shoes: 0x6b4226,
    extras: (box) => {
      bib(box, 0x3d6594, 22);
      box(-11, 22, -6, 22, 6, 12, 0x3d6594);
      box(-17, 61, -16, 34, 1, 33, 0xe5b95c);
      box(-10, 62, -9, 20, 6, 19, 0xe5b95c);
      box(-10, 62, -9, 20, 2, 19, 0xc2452d);
    },
  },
  hardhat: {
    top: 0xff7a2f, legs: 0x34507a, shoes: 0x8a5a2e, sleeve: 0x34507a,
    extras: (box) => {
      box(-11, 28, -6, 22, 2, 13, 0xf4f7c8);
      box(-8, 28, 6, 2, 15, 1, 0xf4f7c8);
      box(6, 28, 6, 2, 15, 1, 0xf4f7c8);
      box(-12, 60, -11, 24, 5, 22, YELLOW);
      box(-10, 65, -9, 20, 3, 18, YELLOW);
      box(-2, 65, -10, 4, 5, 20, 0xffdc6e);
      box(-11, 60, 11, 22, 1, 4, YELLOW);
    },
  },
  mechanic: {
    top: 0x31598a, legs: 0x31598a, shoes: 0x1a1d26,
    extras: (box) => {
      cap(box, 0xd2402a);
      box(-1, 22, 6, 1, 20, 1, 0xc3ccd6);
      box(3, 33, 6, 5, 3, 1, WHITE);
      // wrench
      box(13, 6, 0, 2, 14, 2, 0xaab4c0);
      box(11, 3, 0, 2, 5, 2, 0xaab4c0);
      box(15, 3, 0, 2, 5, 2, 0xaab4c0);
    },
  },
  factory: {
    top: 0x74818f, legs: 0x74818f, shoes: 0x3a2a1e,
    extras: (box) => {
      box(-13, 50, -4, 3, 8, 8, YELLOW);
      box(10, 50, -4, 3, 8, 8, YELLOW);
      box(-12, 64, -2, 24, 2, 3, DARK);
      box(-9, 51, 9, 18, 6, 1, 0xa8d8ea);
      box(-10, 57, 9, 20, 1, 1, DARK);
      box(-11, 28, -6, 22, 2, 13, YELLOW);
    },
  },
  driver: {
    top: 0x5b4a8a, legs: 0x39465a, shoes: 0x5a3622,
    extras: (box) => {
      cap(box, YELLOW);
      // parcel
      box(-9, 23, 7, 18, 12, 11, 0xc99655);
      box(-1, 23, 7, 2, 12, 12, 0xe9d3a6);
      box(-14, 23, 4, 5, 5, 8, 0x5b4a8a);
      box(9, 23, 4, 5, 5, 8, 0x5b4a8a);
    },
  },
  gardener: {
    top: 0x6aa84f, legs: 0x5a4632, shoes: 0x2f7d4f, short: true,
    extras: (box) => {
      cap(box, 0x2f7d4f);
      // broom
      box(14, 4, 4, 2, 40, 2, 0xb98a50);
      box(10, 0, 1, 10, 5, 7, YELLOW);
    },
  },
};

/** A small version for the crowd: every size³ block becomes one cube of its most common colour. */
export function shrink(v: Voxels, size: number): Voxels {
  const cells = new Map<number, Map<number, number>>();
  const at = (i: number) => Math.floor(v.pos[i] / size) + 32;
  for (let i = 0; i < v.count; i++) {
    const k = at(i * 3) | (at(i * 3 + 1) << 6) | (at(i * 3 + 2) << 12);
    const tally = cells.get(k) ?? new Map<number, number>();
    tally.set(v.color[i], (tally.get(v.color[i]) ?? 0) + 1);
    cells.set(k, tally);
  }
  const pos: number[] = [];
  const color: number[] = [];
  const solid = size ** 3 * 0.3;
  for (const [k, tally] of cells) {
    let total = 0;
    let most = 0;
    let main = 0;
    for (const [c, times] of tally) {
      total += times;
      if (times > most) [most, main] = [times, c];
    }
    if (total < solid) continue;
    pos.push((k & 63) - 31.5, ((k >> 6) & 63) - 31.5, (k >> 12) - 31.5);
    color.push(main);
  }
  return { count: color.length, pos: new Float32Array(pos), color: new Uint32Array(color) };
}
