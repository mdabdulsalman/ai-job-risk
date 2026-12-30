import type { ReactNode } from 'react';
import type { Taker } from '../lib/insights';

const SLOTS = 20;

interface Props {
  children: ReactNode;
  /** Share of the job that is gone. Each slot stands for 5%. */
  punched?: number;
  taker?: Taker;
}

/** The yellow card. Slots along the bottom get punched as the job goes. */
export function TimeCard({ children, punched = 0, taker = 'none' }: Props) {
  const holes = punched >= 0.5 ? Math.max(1, Math.round((punched / 100) * SLOTS)) : 0;
  return (
    <div className="card">
      <p className="card-title">My job is</p>
      {children}
      <div className={`slots ${taker}`} aria-hidden="true">
        {Array.from({ length: SLOTS }, (_, i) => (
          <i key={i} className={i < holes ? 'punched' : ''} style={{ transitionDelay: `${i * 60}ms` }} />
        ))}
      </div>
    </div>
  );
}
