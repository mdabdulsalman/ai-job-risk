/** Turns "75%" into a grid of cells, so the number can be built out of cubes. */

const FONT = "900 100px 'Archivo Variable', sans-serif";

export const loadGlyphFont = () => document.fonts?.load(FONT, '0123456789%').catch(() => undefined);

interface Grid {
  cells: [x: number, y: number][];
  width: number;
}

const cache = new Map<string, Grid>();
let sheet: CanvasRenderingContext2D | null = null;

export function textCells(text: string, rows: number): Grid {
  const id = `${text}/${rows}`;
  const hit = cache.get(id);
  if (hit) return hit;
  sheet ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  if (!sheet) return { cells: [], width: 0 };
  const font = FONT.replace('100px', `${rows / 0.69}px`);
  sheet.font = font;
  const width = Math.ceil(sheet.measureText(text).width) + 2;
  const height = rows + 4;
  sheet.canvas.width = width;
  sheet.canvas.height = height;
  sheet.font = font;
  sheet.fillText(text, 1, rows + 2);
  const { data } = sheet.getImageData(0, 0, width, height);
  const cells: [number, number][] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3] > 120) cells.push([x, rows + 1 - y]);
  const grid = { cells, width };
  cache.set(id, grid);
  return grid;
}

export interface NumberShape {
  /** x, y, z per cube, standing on y = 0 and starting at x = 0. */
  points: [number, number, number][];
  cell: number;
  width: number;
  height: number;
}

/** Picks the finest grid whose cells, times the depth, still fit the number of cubes available. */
export function numberShape(text: string, cubes: number, height: number): NumberShape {
  const layers = cubes > 6000 ? 6 : cubes > 2500 ? 4 : cubes > 800 ? 3 : 2;
  let low = 7;
  let high = 120;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (textCells(text, mid).cells.length * layers <= cubes) low = mid;
    else high = mid;
  }
  const { cells, width } = textCells(text, low);
  const cell = height / low;
  const points: [number, number, number][] = [];
  for (let l = 0; l < layers; l++)
    for (const [x, y] of cells) points.push([x * cell, Math.max(0, y) * cell + cell / 2, -l * cell]);
  return { points, cell, width: width * cell, height };
}
