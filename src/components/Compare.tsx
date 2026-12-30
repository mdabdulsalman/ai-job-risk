import { useState } from 'react';
import type { Job, Meta, Rating } from '../data/types';
import { count, money, percent } from '../lib/format';
import { outlook } from '../lib/insights';
import type { JobSearch, Match } from '../lib/search';
import { JobInput } from './JobInput';

interface Row {
  name: string;
  show: (j: Job) => string;
  value: (j: Job) => number | null;
  /** Whether a bigger value is the better one. */
  up: boolean;
}

const RATINGS: Rating[] = ['Low', 'Moderate', 'High', 'Very high'];
const orNone = (n: number | null, f: (n: number) => string) => (n === null ? 'No data' : f(n));

export function Compare({ job, jobs, meta, search }: { job: Job; jobs: Job[]; meta: Meta; search: JobSearch | null }) {
  const [other, setOther] = useState<Match | null>(null);
  const rows: Row[] = [
    { name: 'Exposed to AI', show: (j) => percent(j.ai), value: (j) => Math.round(j.ai), up: false },
    { name: 'Robots can do', show: (j) => percent(j.robot), value: (j) => Math.round(j.robot), up: false },
    {
      name: 'US government AI rating',
      show: (j) => j.rating ?? 'No data',
      value: (j) => (j.rating ? RATINGS.indexOf(j.rating) : null),
      up: false,
    },
    { name: `Median pay, ${meta.payYear}`, show: (j) => orNone(j.pay, money), value: (j) => j.pay, up: true },
    { name: 'Openings a year', show: (j) => orNone(j.openings, count), value: (j) => j.openings, up: true },
    { name: `Demand until ${meta.projectionEnd}`, show: (j) => outlook(j, meta), value: (j) => j.growth, up: true },
    { name: 'Outlook score', show: (j) => `${j.score.toFixed(1)} / 10`, value: (j) => j.score, up: true },
  ];
  const pair = other && [job, jobs[other.index]];
  const wins = (r: Row, me: Job, them: Job) => {
    const a = r.value(me);
    const b = r.value(them);
    return a !== null && b !== null && a !== b && a > b === r.up;
  };
  return (
    <section className="compare">
      <h3>Compare with another job</h3>
      <JobInput search={search} value={other?.label ?? ''} label="Job to compare with" placeholder="Type another job" onPick={setOther} />
      {pair && (
        <table>
          <thead>
            <tr>
              <td />
              {pair.map((j, i) => (
                <th key={i} scope="col">
                  {j.title}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                {pair.map((j, i) => (
                  <td key={i} className={wins(r, j, pair[1 - i]) ? 'better' : ''}>
                    {r.show(j)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
