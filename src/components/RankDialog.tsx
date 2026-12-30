import { useState } from 'react';
import { planYear } from '../config';
import type { Job, JobIndex } from '../data/types';
import { count, money, percent } from '../lib/format';
import { SAFE, exposure, nextMoves, promising, riskiest, safest } from '../lib/insights';
import { Modal } from './Modal';
import type { ListKind } from './Nav';

interface Props {
  kind: ListKind;
  index: JobIndex;
  /** When true, only the first rows of the "where to go" list are readable. */
  locked: boolean;
  onUnlock: (degree: boolean, total: number) => void;
  onOpen: (index: number) => void;
  onClose: () => void;
  degree?: boolean;
}

const FREE = 3;
const TEASER = 6;

export function RankDialog(p: Props) {
  const { jobs, meta } = p.index;
  const [degree, setDegree] = useState(p.degree ?? true);
  const open = (j: Job) => p.onOpen(jobs.indexOf(j));

  if (p.kind !== 'next') {
    const risk = p.kind === 'risk';
    const list = risk ? riskiest(jobs) : safest(jobs);
    return (
      <Modal title={risk ? 'Highest risk jobs' : 'Safest jobs, best paid first'} onClose={p.onClose}>
        <p>
          {risk ? (
            <>
              <b className="ai">Dark</b> is AI, <b className="robot">red</b> is robots. Median pay is from {meta.payYear}.
            </>
          ) : (
            `Jobs that need a degree, with under ${SAFE}% exposed to AI or robots. Median pay is from ${meta.payYear}.`
          )}
        </p>
        <ol className="rows">
          {list.map((j) => {
            const { value, taker } = exposure(j);
            return (
              <li key={j.id}>
                <button type="button" onClick={() => open(j)}>
                  <b className={taker}>{percent(value)}</b>
                  <span>{j.title}</span>
                  <small>{money(j.pay!)}</small>
                </button>
              </li>
            );
          })}
        </ol>
      </Modal>
    );
  }

  const list = nextMoves(jobs, meta, degree);
  const free = p.locked ? list.slice(0, FREE) : list;
  const row = (j: Job) => (
    <li key={j.id}>
      <button type="button" onClick={() => open(j)}>
        <b className="none">{money(j.pay!)}</b>
        <span>{j.title}</span>
        <small>{count(j.openings!)} openings a year</small>
      </button>
    </li>
  );
  return (
    <Modal title={`Where to go in ${planYear()}`} onClose={p.onClose} className="next">
      <p>Under {promising(degree)}% of these is exposed to AI or robots. They pay more than the typical US job, and hiring grows faster than average. Median pay is from {meta.payYear}.</p>
      <div className="tabs" role="group" aria-label="Education">
        {[true, false].map((d) => (
          <button key={String(d)} type="button" aria-pressed={d === degree} onClick={() => setDegree(d)}>
            {d ? 'With a degree' : 'No 4-year degree'}
          </button>
        ))}
      </div>
      <ol className="rows">{free.map(row)}</ol>
      {p.locked && list.length > FREE && (
        <div className="locked">
          <ol className="rows" inert aria-hidden="true">
            {list.slice(FREE, FREE + TEASER).map(row)}
          </ol>
          <button type="button" className="primary" onClick={() => p.onUnlock(degree, list.length)}>
            Show all {list.length} jobs
          </button>
        </div>
      )}
    </Modal>
  );
}
