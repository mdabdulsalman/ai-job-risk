import { type PointerEvent, type Ref, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { Job } from '../data/types';
import { exposure } from '../lib/insights';
import { percent } from '../lib/format';
import { prefersStill } from '../lib/motion';
import type { FigureScene, Rect } from '../scene/figure';

export interface FigureHandle {
  /** Null when WebGL is not available. */
  scene: () => FigureScene | null;
}

const subject = (job: Job) => ({ id: job.id, ...exposure(job) });

/** The worker and the number. The canvas fills the parent; this element marks the free area to use. */
export function Figure({ ref, job }: { ref: Ref<FigureHandle>; job: Job }) {
  const area = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<FigureScene | null>(null);
  const current = useRef(job);
  const drag = useRef<number | null>(null);
  const [flat, setFlat] = useState(false);
  current.current = job;

  useImperativeHandle(ref, () => ({ scene: () => scene.current }));

  useEffect(() => {
    let live = true;
    let clean = () => {};
    Promise.all([import('../scene/figure'), import('../scene/glyphs').then((g) => g.loadGlyphFont())])
      .then(([{ FigureScene }]) => {
        const c = canvas.current;
        const box = area.current;
        const stage = c?.parentElement;
        if (!live || !c || !box || !stage) return;
        const s = new FigureScene(c);
        scene.current = s;
        const fit = () => {
          const outer = stage.getBoundingClientRect();
          const inner = box.getBoundingClientRect();
          const rect: Rect = { x: inner.left - outer.left, y: inner.top - outer.top, width: inner.width, height: inner.height };
          if (outer.width && inner.width) s.resize(outer.width, outer.height, rect);
        };
        const sizes = new ResizeObserver(fit);
        sizes.observe(stage);
        sizes.observe(box);
        fit();
        void s.show(subject(current.current), !prefersStill());
        clean = () => {
          sizes.disconnect();
          s.dispose();
          scene.current = null;
        };
      })
      .catch(() => live && setFlat(true));
    return () => {
      live = false;
      clean();
    };
  }, []);

  useEffect(() => {
    void scene.current?.show(subject(job), !prefersStill());
  }, [job]);

  const move = (e: PointerEvent) => {
    if (drag.current === null) return;
    scene.current?.turn((e.clientX - drag.current) * 0.008);
    drag.current = e.clientX;
  };
  const stop = () => {
    drag.current = null;
  };
  const { value, taker } = exposure(job);
  return (
    <>
      <canvas className="figure-canvas" ref={canvas} aria-hidden="true" />
      <div
        ref={area}
        className="figure"
        onPointerDown={(e) => {
          drag.current = e.clientX;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        {flat && (
          <span className={`flat-number ${taker}`} aria-hidden="true">
            {percent(value)}
          </span>
        )}
      </div>
    </>
  );
}
