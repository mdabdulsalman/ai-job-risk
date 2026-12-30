import type { Meta } from '../data/types';
import { percent } from '../lib/format';
import { TASK_THRESHOLD } from '../lib/insights';
import { Modal } from './Modal';

export function MethodDialog({ meta, onClose }: { meta: Meta; onClose: () => void }) {
  return (
    <Modal title="How the numbers work" onClose={onClose} className="method">
      <h3>AI</h3>
      <p>
        The AI share is a weighted average of three published studies. Two measure what people already use AI for, and one measures what AI
        could do. Real use counts for more, because it shows what is happening now.
      </p>
      <ul>
        {meta.measures.map((m) => (
          <li key={m.url}>
            <strong>{percent(m.weight * 100)}</strong>{' '}
            <a href={m.url} target="_blank" rel="noopener">
              {m.name}
            </a>
            : {m.detail}
          </li>
        ))}
      </ul>
      <p>
        Next to it you see the category from the US Bureau of Labor Statistics. It is not part of our
        number, but it is not fully independent either: it combines five studies, and these three are among them. A task
        is crossed out once people are seen using AI on {TASK_THRESHOLD}% of it.
      </p>
      <h3>Robots</h3>
      <p>
        The robot share comes from Anthropic’s “What work can robots do?” data, in which a model rated each physical task against robots
        that exist today. It counts the working time spent on tasks that robots do in places made for people, such as warehouses and public
        roads. Work they only do inside fenced or purpose-built cells is left out.
      </p>
      <h3>The big number</h3>
      <p>
        It is the larger of the AI share and the robot share. They overlap, so they are never added up. Exposed work is work AI can help with or
        do. It is not a forecast of lost jobs.
      </p>
      <h3>Outlook score</h3>
      <p>Half is how little of the job is exposed, a quarter is pay and a quarter is projected growth.</p>
      <h3>Pay and demand</h3>
      <p>
        Median pay is for {meta.payYear}. Growth and yearly openings are government projections to {meta.projectionEnd}.
      </p>
      <h3>Other sources</h3>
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
