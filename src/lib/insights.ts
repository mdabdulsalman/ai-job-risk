import type { Job, Meta, Task } from '../data/types';
import { count, lowerFirst, money, percent, roughMoney } from './format';

export type Taker = 'ai' | 'robot' | 'none';

export interface Exposure {
  value: number;
  taker: Taker;
}

/** The one number a job is judged by: whichever of AI or robots covers more of it. */
export function exposure(job: Job): Exposure {
  const value = Math.max(job.ai, job.robot);
  if (Math.round(value) < 1) return { value, taker: 'none' };
  return { value, taker: job.robot > job.ai ? 'robot' : 'ai' };
}

export function level(value: number): string {
  if (Math.round(value) < 1) return 'None';
  if (value < 10) return 'Low';
  if (value < 30) return 'Some';
  if (value < 60) return 'High';
  return 'Very high';
}

// ---------------------------------------------------------------- ranked lists

/** Catch-all codes such as "Engineers, All Other" have no clear task list, so lists skip them. */
const isCatchAll = (job: Job) => /all other/i.test(job.title);
const LIST = 30;

export const riskiest = (jobs: Job[]) =>
  jobs
    .filter((j) => j.pay !== null && !isCatchAll(j))
    .sort((a, b) => exposure(b).value - exposure(a).value)
    .slice(0, LIST);

export const safest = (jobs: Job[]) =>
  jobs
    .filter((j) => j.pay !== null && !isCatchAll(j) && exposure(j).taker === 'none')
    .sort((a, b) => b.pay! - a.pay!)
    .slice(0, LIST);

/** Under 10% exposed, paid above the US median, and hiring faster than average. */
export const nextMoves = (jobs: Job[], meta: Meta, degree: boolean) =>
  jobs
    .filter(
      (j) =>
        !isCatchAll(j) &&
        j.degree === degree &&
        exposure(j).value < 10 &&
        j.growth !== null &&
        j.growth > meta.averageGrowth &&
        j.pay !== null &&
        j.pay > meta.medianPay &&
        j.openings !== null,
    )
    .sort((a, b) => b.openings! - a.openings!)
    .slice(0, LIST);

// ---------------------------------------------------------------- tasks

/** AI has to be seen on at least a tenth of a task before the task counts as going. */
export const TASK_THRESHOLD = 10;
export const byAi = (t: Task) => t.ai >= TASK_THRESHOLD;
const going = (t: Task) => byAi(t) || t.robot;

export function splitTasks(tasks: Task[]): { going: Task[]; yours: Task[] } {
  const weight = (t: Task) => Math.max(t.ai, t.robot ? 50 : 0);
  return {
    going: tasks.filter(going).sort((a, b) => weight(b) - weight(a)),
    yours: tasks.filter((t) => !going(t)),
  };
}

// ---------------------------------------------------------------- sentences

export function headline(job: Job): string {
  const { taker } = exposure(job);
  if (taker === 'none') return 'of this job. Nothing is taking it yet.';
  return taker === 'robot' ? 'of this job is work robots can already do' : 'of this job is already being done with AI';
}

export function subline(job: Job, meta: Meta): string {
  const { value, taker } = exposure(job);
  const parts: string[] = [];
  if (job.pay !== null) {
    parts.push(
      taker === 'none'
        ? `The full ${money(job.pay)} median salary (${meta.payYear}) is still yours.`
        : `That is about ${roughMoney((job.pay * value) / 100)} of the ${money(job.pay)} median salary in ${meta.payYear}.`,
    );
  }
  if (taker === 'robot') {
    parts.push(job.ai >= 1 ? `AI covers ${percent(job.ai)} on its own side.` : 'AI itself does almost none of it.');
  } else {
    parts.push(
      job.robot >= 1
        ? `Robots can do ${percent(job.robot)}.`
        : job.robotBuilt >= 5
          ? `Robots could do ${percent(job.robotBuilt)}, but only in places built for them.`
          : 'Robots can do almost none of it.',
    );
  }
  return parts.join(' ');
}

export interface PlanStep {
  title: string;
  text: string;
  /** Index of a job to link to in front of the text. */
  job?: number;
}

export function plan(job: Job, jobs: Job[], tasks: Task[]): PlanStep[] {
  const top = tasks.filter(byAi).sort((a, b) => b.ai - a.ai)[0];
  const [first, second] = job.strengths;
  const next = job.safer[0];
  const { value } = exposure(job);
  return [
    top
      ? {
          title: 'Hand this over first',
          text: `Start with one task: ${lowerFirst(top.short)}. Let AI draft it, then spend your time checking it.`,
        }
      : {
          title: 'Give AI the paperwork',
          text: 'The core of this job is out of its reach. The emails, notes and schedules around it are not.',
        },
    {
      title: 'Be known for this',
      text: first
        ? `${first[0]}${second ? ` and ${lowerFirst(second[0])}` : ''}. This job still needs a person for that.`
        : 'The tasks nobody can automate yet. They are listed below.',
    },
    next !== undefined
      ? {
          title: 'Keep a plan B',
          job: next,
          text: `${money(jobs[next].pay!)} a year, and ${percent(exposure(jobs[next]).value)} of it is exposed today.`,
        }
      : {
          title: 'Ask for more money',
          text:
            value < 10
              ? 'You are hard to replace. That is a good reason to open the pay conversation.'
              : 'No related job is both safer and better paid, so the best move is a better price here.',
        },
  ];
}

export function payAndDemand(job: Job, meta: Meta): string[] {
  const lines: string[] = [];
  const { value, taker } = exposure(job);
  if (job.pay !== null) {
    const gap = Math.round((job.pay / meta.medianPay - 1) * 100);
    const compare = gap === 0 ? 'the same as' : `${Math.abs(gap)}% ${gap > 0 ? 'more' : 'less'} than`;
    lines.push(`The middle earner made ${money(job.pay)} in ${meta.payYear}, ${compare} the typical US worker.`);
    if (taker !== 'none') {
      const who = taker === 'robot' ? 'Robots' : 'AI';
      lines.push(`${who} can be on ${percent(value)} of the work. That is ${roughMoney((job.pay * value) / 100)} of the pay.`);
    }
  }
  if (job.growth !== null) lines.push(`Demand until ${meta.projectionEnd}: ${outlook(job, meta)}.`);
  if (job.openings !== null) {
    lines.push(`About ${count(job.openings)} places open up each year, mostly because people retire or move on.`);
  }
  return lines;
}

export function outlook(job: Job, meta: Meta): string {
  const g = job.growth;
  if (g === null) return 'no data';
  const amount = `${Math.abs(g).toFixed(1).replace(/\.0$/, '')}%`;
  if (g <= -1) return `shrinking by ${amount}`;
  if (g < 1) return 'about flat';
  return `growing ${amount}${g > meta.averageGrowth ? ', faster than average' : ''}`;
}

export const strengthLabel = (v: number) => (v >= 80 ? 'Vital' : v >= 65 ? 'Very important' : v >= 50 ? 'Important' : 'Helps');

export const shareText = (job: Job, name: string) => {
  const { value, taker } = exposure(job);
  if (taker === 'none') return `Neither AI nor robots are doing my job yet (${name}). What about yours?`;
  const who = taker === 'robot' ? 'Robots can already do' : 'AI is already doing';
  return `${who} ${percent(value)} of my job (${name}). What about yours?`;
};
