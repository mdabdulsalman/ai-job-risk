import { type ReactNode, useState } from 'react';
import { planYear } from '../config';
import type { Job, Meta, Task } from '../data/types';
import { count, money, percent } from '../lib/format';
import { byAi, exposure, level, payAndDemand, plan, splitTasks, strengthLabel } from '../lib/insights';
import type { JobSearch } from '../lib/search';
import { Compare } from './Compare';

interface Props {
  job: Job;
  jobs: Job[];
  meta: Meta;
  tasks: Task[] | null;
  wait: string;
  search: JobSearch | null;
  onOpen: (index: number) => void;
  footer: ReactNode;
}

export function Report({ job, jobs, meta, tasks, wait, search, onOpen, footer }: Props) {
  const { value, taker } = exposure(job);
  const { going, yours } = splitTasks(tasks ?? []);
  const people = jobs.some((j) => j.people !== null);
  const facts: [string, string][] = [
    [`${job.score.toFixed(1)} / 10`, 'outlook score'],
    [level(value), taker === 'robot' ? 'robot exposure' : 'AI exposure'],
    [job.pay === null ? 'No data' : money(job.pay), `median pay, ${meta.payYear}`],
    ...(people ? [[job.people === null ? 'No data' : count(job.people), 'people do this in the US'] as [string, string]] : []),
    [job.openings === null ? 'No data' : count(job.openings), 'openings a year'],
  ];
  return (
    <section id="report" className="report" aria-labelledby="report-title">
      <h2 id="report-title">{job.title}: the full report</h2>
      <dl className="facts">
        {facts.map(([v, k]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <section className="plan" aria-labelledby="plan-title">
        <h3 id="plan-title">Your plan for {planYear()}</h3>
        <ol>
          {plan(job, jobs, tasks ?? []).map((s) => (
            <li key={s.title}>
              <h4>{s.title}</h4>
              <p>
                {s.job !== undefined && (
                  <>
                    <button type="button" className="link" onClick={() => onOpen(s.job!)}>
                      {jobs[s.job].title}
                    </button>
                    {': '}
                  </>
                )}
                {s.text}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <div className="pair">
        <section>
          <h3>{!tasks ? 'Tasks already going' : going.length ? `${going.length} of ${tasks.length} tasks are already going` : 'Nothing is going yet'}</h3>
          {tasks ? <TaskList tasks={going} going /> : <p className="quiet">{wait}</p>}
        </section>
        <section>
          <h3>{!tasks ? 'Tasks that need you' : yours.length ? `${yours.length} still need you` : 'Every listed task is exposed'}</h3>
          {tasks ? <TaskList tasks={yours} /> : <p className="quiet">{wait}</p>}
        </section>
      </div>

      <div className="pair">
        <section>
          <h3>What keeps a person in this job</h3>
          {job.strengths.length ? (
            <ul className="strengths">
              {job.strengths.map(([name, v]) => (
                <li key={name}>
                  <span>{name}</span>
                  <span>{strengthLabel(v)}</span>
                  <i style={{ width: `${v}%` }} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="quiet">No survey data for this job.</p>
          )}
        </section>
        <section className="prose">
          <h3>Pay and demand</h3>
          {payAndDemand(job, meta).map((line) => (
            <p key={line}>{line}</p>
          ))}
        </section>
      </div>

      <div className="pair">
        <section>
          <h3>Safer jobs that pay more</h3>
          {job.safer.length ? (
            <ul className="moves ruled">
              {job.safer.map((i) => (
                <li key={jobs[i].id}>
                  <button type="button" onClick={() => onOpen(i)}>
                    {jobs[i].title}
                    <span>{percent(exposure(jobs[i]).value)}</span>
                    <span>{money(jobs[i].pay!)}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="quiet">
              {value < 5 ? 'You are already in one of the safe ones.' : 'No related job is both safer and better paid.'}
            </p>
          )}
        </section>
        <Compare job={job} jobs={jobs} meta={meta} search={search} />
      </div>
      <footer>{footer}</footer>
    </section>
  );
}

const FIRST = 8;

function TaskList({ tasks, going = false }: { tasks: Task[]; going?: boolean }) {
  const [all, setAll] = useState(false);
  const shown = all ? tasks : tasks.slice(0, FIRST);
  return (
    <>
      <ul className={`tasks ${going ? 'gone' : ''}`}>
        {shown.map((t) => (
          <li key={t.full ?? t.short} title={t.full}>
            <span>{t.short}</span>
            {going && (byAi(t) ? <b>AI</b> : <b className="robot">Robot</b>)}
          </li>
        ))}
      </ul>
      {tasks.length > shown.length && (
        <button type="button" className="link" onClick={() => setAll(true)}>
          Show {tasks.length - shown.length} more
        </button>
      )}
    </>
  );
}
