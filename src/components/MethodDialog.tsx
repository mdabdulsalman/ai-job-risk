import type { Meta } from '../data/types';
import { TASK_THRESHOLD } from '../lib/insights';
import { Modal } from './Modal';

export function MethodDialog({ meta, onClose }: { meta: Meta; onClose: () => void }) {
  return (
    <Modal title="How the numbers work" onClose={onClose} className="method">
      <h3>AI</h3>
      <p>
        The AI share is <em>observed exposure</em> from the Anthropic Economic Index: how much of a job’s task list people are
        already seen handing to an AI assistant at work, with automated use counting for more than advice. It measures use, not job losses. A task
        counts as going once AI is seen on {TASK_THRESHOLD}% of it.
      </p>
      <h3>Robots</h3>
      <p>
        The robot share comes from Anthropic’s “What work can robots do?” data, in which a model rated each physical task against robots
        that exist today. It counts the working time spent on tasks that robots do in places made for people, such as warehouses and public
        roads. Work they only do inside fenced or purpose-built cells is left out.
      </p>
      <h3>The big number</h3>
      <p>It is the larger of the two shares. They overlap, so they are never added up.</p>
      <h3>Outlook score</h3>
      <p>
        {meta.averageGrowth === null
          ? 'Two thirds is how little of the job is exposed, and one third is pay.'
          : 'Half is how little of the job is exposed, a quarter is pay and a quarter is projected growth.'}
      </p>
      <h3>Pay and demand</h3>
      <p>
        Median pay is for {meta.payYear}. Openings are yearly averages projected to {meta.projectionEnd}.
      </p>
      <h3>Sources</h3>
      <ul>
        {meta.sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noopener">
              {s.name}
            </a>
            : {s.detail}
          </li>
        ))}
      </ul>
      <p>All figures are for the United States. Built {meta.built}.</p>
    </Modal>
  );
}
