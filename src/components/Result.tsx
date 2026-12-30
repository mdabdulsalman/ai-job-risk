import { type Ref, useMemo } from 'react';
import type { JobIndex, Task } from '../data/types';
import { money, percent } from '../lib/format';
import { exposure, headline, headlineTasks, splitTasks, subline } from '../lib/insights';
import type { JobSearch, Match } from '../lib/search';
import { Figure, type FigureHandle } from './Figure';
import { JobInput } from './JobInput';
import { type ListKind, Nav } from './Nav';
import { Report } from './Report';
import { Sources } from './Sources';
import { TimeCard } from './TimeCard';

interface Props {
  figure: Ref<FigureHandle>;
  index: JobIndex;
  search: JobSearch | null;
  current: number;
  name: string;
  /** Null while loading, 'error' when the file could not be fetched. */
  tasks: Task[] | null | 'error';
  onPick: (m: Match) => void;
  onHome: () => void;
  onList: (kind: ListKind) => void;
  onMethod: () => void;
  onShare: () => void;
}

export function Result(p: Props) {
  const { jobs, meta } = p.index;
  const job = jobs[p.current];
  const { value, taker } = exposure(job);
  const tasks = Array.isArray(p.tasks) ? p.tasks : null;
  const split = useMemo(() => splitTasks(tasks ?? []), [tasks]);
  const shown = headlineTasks(split.going, taker);
  const open = (i: number) => p.onPick({ index: i, label: jobs[i].title });
  const wait = p.tasks === 'error' ? 'The task list did not load. Reload the page to try again.' : 'Loading the task list.';

  return (
    <>
      <main className="result">
        <Nav onOpen={p.onList} onHome={p.onHome} />
        <div className="side">
          <TimeCard punched={value} taker={taker}>
            <JobInput search={p.search} value={p.name} label="Your job" placeholder="type it here" onPick={p.onPick} />
          </TimeCard>
          <div className="verdict" aria-live="polite">
            <h1>
              <span className={`verdict-number ${taker}`}>{percent(value)} </span>
              {headline(job)}
            </h1>
            <p>{subline(job, meta)}</p>
          </div>
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={() => document.getElementById('report')?.scrollIntoView({ behavior: 'smooth' })}
            >
              See the full report
            </button>
            <button type="button" className="outline" onClick={p.onShare}>
              Post my result
            </button>
          </div>
        </div>
        <Figure ref={p.figure} job={job} />
        <div className="glance">
          <section>
            <h2>{taker === 'robot' ? 'Robots can already do' : 'AI already does'}</h2>
            {tasks ? (
              shown.length ? (
                <ul className="gone">
                  {shown.slice(0, 3).map((t) => (
                    <li key={t.full ?? t.short}>{t.short}</li>
                  ))}
                </ul>
              ) : (
                <p className="quiet">Nobody has been seen using AI for these tasks yet.</p>
              )
            ) : (
              <p className="quiet">{wait}</p>
            )}
          </section>
          <section>
            <h2>Still yours</h2>
            <ul>
              {split.yours.slice(0, 3).map((t) => (
                <li key={t.full ?? t.short}>{t.short}</li>
              ))}
            </ul>
          </section>
          <section>
            <h2>{job.safer.length ? 'Safer, and pays more' : value < 5 ? 'You are already safe' : 'Nothing safer to suggest'}</h2>
            {job.safer.length === 0 && (
              <p className="quiet">
                {value < 5 ? 'Very little of this job is exposed today.' : 'We have no safer, better paid job to suggest.'}
              </p>
            )}
            {job.safer.length > 0 && (
              <ul className="moves">
                {job.safer.slice(0, 3).map((i) => (
                  <li key={jobs[i].id}>
                    <button type="button" onClick={() => open(i)}>
                      {jobs[i].title}
                      <span>
                        {percent(exposure(jobs[i]).value)}, {money(jobs[i].pay!)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
      <Report
        key={job.id}
        job={job}
        jobs={jobs}
        meta={meta}
        tasks={tasks}
        wait={wait}
        search={p.search}
        onOpen={open}
        footer={<Sources meta={meta} onMethod={p.onMethod} />}
      />
    </>
  );
}
