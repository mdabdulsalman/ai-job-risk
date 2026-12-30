import type { Job } from '../data/types';
import type { FigureScene } from '../scene/figure';
import { exposure, headline } from './insights';
import { percent } from './format';
import { siteUrl } from './url';

const W = 1200;
const H = 675;
const FONT = "'Archivo Variable', sans-serif";
const INK = '#11243b';
const NUMBER = { ai: INK, robot: '#d2402a', none: '#0b7353' };

/** Draws the picture for a post: the worker, the number and the job on the yellow card. */
export async function sharePicture(scene: FigureScene | null, job: Job, name: string): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const { value, taker } = exposure(job);
  const font = (size: number, weight = 800) => `${weight} ${size}px ${FONT}`;
  const text = (t: string, x: number, y: number, size: number, max: number, fill = INK, align: CanvasTextAlign = 'left') => {
    let s = size;
    do c.font = font(s);
    while (c.measureText(t).width > max && --s > 16);
    c.fillStyle = fill;
    c.textAlign = align;
    c.fillText(t, x, y);
  };

  c.fillStyle = '#dce8f0';
  c.fillRect(0, 0, W, H);
  if (scene) scene.snapshot(W, H, { x: 30, y: 170, width: W - 60, height: 395 }, (gl) => c.drawImage(gl, 0, 0, W, H));
  else text(percent(value), W / 2, 460, 300, W - 100, NUMBER[taker], 'center');

  // The card
  const card = { x: 40, y: 34, w: 1120, h: 118, cut: 34 };
  c.fillStyle = '#ffcb2e';
  c.beginPath();
  c.moveTo(card.x, card.y);
  c.lineTo(card.x + card.w - card.cut, card.y);
  c.lineTo(card.x + card.w, card.y + card.cut);
  c.lineTo(card.x + card.w, card.y + card.h);
  c.lineTo(card.x, card.y + card.h);
  c.fill();
  text('My job is', card.x + 26, card.y + 38, 24, 300);
  text(name, card.x + 26, card.y + 92, 52, card.w - 90);

  text(headline(job).replace('this job', 'my job'), 40, 636, 38, 830);
  const site = siteUrl().replace(/^https?:\/\/|\/$/g, '');
  if (!/^(localhost|127\.)/.test(site)) text(site, W - 40, 636, 20, 270, '#4b6078', 'right');
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error('No picture'))), 'image/png'));
}

export const postLink = (text: string, url: string) =>
  `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
