import type { Job, Meta } from '../data/types';
import { percent } from '../lib/format';
import { agreementText, level } from '../lib/insights';

/** Shows the working: each study's own number, its weight, and the government's category as a second opinion. */
export function Evidence({ job, meta }: { job: Job; meta: Meta }) {
  return (
    <section className="evidence" aria-labelledby="evidence-title">
      <h3 id="evidence-title">Where the AI number comes from</h3>
      <div className="pair">
        <ul className="strengths">
          {meta.measures.map((m, i) => {
            const value = job.measures[i];
            return (
              <li key={m.name}>
                <span>
                  {m.name}
                  <small>
                    {m.kind === 'use' ? 'People already use AI for it' : 'AI could do it'}, counts for {percent(m.weight * 100)}
                  </small>
                </span>
                <span className="figure-cell">{value === null ? 'No data' : percent(value)}</span>
                <i style={{ width: `${value ?? 0}%` }} />
              </li>
            );
          })}
        </ul>
        <div className="prose">
          <p>
            <strong>{percent(job.ai)} exposed to AI</strong> is the weighted average, a <strong>{level(job.ai).toLowerCase()}</strong> level.{' '}
            {agreementText[job.agreement]}
          </p>
          {job.rating && (
            <p>
              The US Bureau of Labor Statistics rates this job&rsquo;s AI exposure <strong>{job.rating.toLowerCase()}</strong>.
            </p>
          )}
          <p className="quiet">Exposed means AI can help with the work or do it. It does not mean the job will be lost.</p>
        </div>
      </div>
    </section>
  );
}
