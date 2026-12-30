import { type Ref, useEffect, useImperativeHandle, useRef } from 'react';
import { POPULAR } from '../config';
import type { JobIndex } from '../data/types';
import { exposure } from '../lib/insights';
import { percent } from '../lib/format';
import { prefersStill } from '../lib/motion';
import type { JobSearch, Match } from '../lib/search';
import type { CrowdScene } from '../scene/crowd';
import { JobInput } from './JobInput';
import { type ListKind, Nav } from './Nav';
import { Sources } from './Sources';
import { TimeCard } from './TimeCard';

/** Safari has no requestIdleCallback; a short wait lets the first paint through there. */
const quiet = () =>
  new Promise<void>((go) =>
    typeof requestIdleCallback === 'function' ? requestIdleCallback(() => go(), { timeout: 1500 }) : setTimeout(go, 60),
  );

export interface HomeHandle {
  /** Plays the exit. Resolves at once when there is nothing to animate. */
  leave: () => Promise<void>;
}

interface Props {
  ref: Ref<HomeHandle>;
  index: JobIndex | null;
  search: JobSearch | null;
  leaving: boolean;
  onPick: (m: Match) => void;
  onList: (kind: ListKind) => void;
  onMethod: () => void;
}

export function Home({ ref, index, search, leaving, onPick, onList, onMethod }: Props) {
  const root = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<CrowdScene | null>(null);

  useImperativeHandle(ref, () => ({
    leave: async () => {
      if (!prefersStill()) await scene.current?.collapse();
    },
  }));

  // The crowd is heavy to build, so it waits until searching works and the browser has a quiet moment.
  const ready = index !== null;
  useEffect(() => {
    if (!ready) return;
    let live = true;
    let clean = () => {};
    quiet()
      .then(() => import('../scene/crowd'))
      .then(({ CrowdScene }) => {
        const el = root.current;
        const c = canvas.current;
        if (!live || !el || !c) return;
        const crowd = new CrowdScene(c);
        scene.current = crowd;
        const fit = () => crowd.resize(el.clientWidth, el.clientHeight);
        const sizes = new ResizeObserver(fit);
        sizes.observe(el);
        fit();
        c.classList.add('on');
        const still = prefersStill();
        const move = (e: PointerEvent) => {
          const r = c.getBoundingClientRect();
          crowd.point([e.clientX - r.left, e.clientY - r.top]);
        };
        const out = () => crowd.point(null);
        const lift = (e: PointerEvent) => e.pointerType !== 'mouse' && out();
        const visible = () => (document.hidden ? crowd.stop() : crowd.start());
        if (!still) {
          crowd.start();
          el.addEventListener('pointermove', move);
          el.addEventListener('pointerdown', move);
          el.addEventListener('pointerleave', out);
          el.addEventListener('pointerup', lift);
          document.addEventListener('visibilitychange', visible);
        }
        clean = () => {
          sizes.disconnect();
          el.removeEventListener('pointermove', move);
          el.removeEventListener('pointerdown', move);
          el.removeEventListener('pointerleave', out);
          el.removeEventListener('pointerup', lift);
          document.removeEventListener('visibilitychange', visible);
          crowd.dispose();
          scene.current = null;
        };
      })
      // The crowd is decoration. Without WebGL the page still works.
      .catch(() => {});
    return () => {
      live = false;
      clean();
    };
  }, [ready]);

  const jobs = index?.jobs;
  const example = jobs?.find((j) => j.id === POPULAR[0][1]);
  return (
    <main className={`home ${leaving ? 'leaving' : ''}`} ref={root}>
      <canvas ref={canvas} aria-hidden="true" />
      <div className="veil" />
      <Nav onOpen={onList} />
      <div className="intro">
        <h1>Is AI coming for my&nbsp;job?</h1>
        <p className="lede">
          {example ? `AI already does ${percent(exposure(example).value)} of a programmer’s job.` : 'AI already does part of most desk jobs.'}
          <br />
          How much of yours?
        </p>
        <TimeCard>
          <JobInput search={search} value="" label="Your job" placeholder="type it here" button="Check" onPick={onPick} autoFocus />
        </TimeCard>
        <p className="popular-title" id="popular">
          Or try one of these
        </p>
        <ul className="chips" aria-labelledby="popular">
          {POPULAR.map(([label, id]) => {
            const i = jobs?.findIndex((j) => j.id === id) ?? -1;
            return (
              <li key={id}>
                <button type="button" disabled={i < 0} onClick={() => onPick({ index: i, label })}>
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <Sources meta={index?.meta ?? null} onMethod={onMethod} />
    </main>
  );
}
