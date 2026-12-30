import type { Job, Meta, Rating, Task } from '../data/types';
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

/** Cut-offs chosen so that our groups match the BLS categories for as many jobs as possible (86%). */
export function level(value: number): Rating {
  if (value < 5) return 'Low';
  if (value < 13) return 'Moderate';
  if (value < 22) return 'High';
  return 'Very high';
}

// ---------------------------------------------------------------- ranked lists

/** Lists skip unlisted jobs, and catch-all codes such as "Engineers, All Other" that have no clear task list. */
const fitsLists = (job: Job) => job.listed && !/all other/i.test(job.title);
const LIST = 30;
/** Limits for the two hopeful lists, in percent. */
export const SAFE = 13;
/** Degree jobs get more room, or nearly all of them would be medical. */
export const promising = (degree: boolean) => (degree ? 25 : 15);

export const riskiest = (jobs: Job[]) =>
  jobs
    .filter((j) => j.pay !== null && fitsLists(j))
    .sort((a, b) => exposure(b).value - exposure(a).value)
    .slice(0, LIST);

/** Only jobs that need a degree, because that is who the site is for. */
export const safest = (jobs: Job[]) =>
  jobs
    .filter((j) => j.pay !== null && fitsLists(j) && j.degree === true && exposure(j).value < SAFE)
    .sort((a, b) => b.pay! - a.pay!)
    .slice(0, LIST);

/** Little exposed, paid above the US median, and hiring faster than average. */
export const nextMoves = (jobs: Job[], meta: Meta, degree: boolean) =>
  jobs
    .filter(
      (j) =>
        fitsLists(j) &&
        j.degree === degree &&
        exposure(j).value < promising(degree) &&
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

/** The tasks behind the headline: AI tasks for an AI number, robot tasks for a robot number. */
export const headlineTasks = (tasks: Task[], taker: Taker) => tasks.filter(taker === 'robot' ? (t) => t.robot : byAi);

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
  if (taker === 'none') return 'of this job. Nothing is close to taking it.';
  return taker === 'robot' ? 'of this job is work robots can already do' : 'of this job is exposed to AI';
}

export function subline(job: Job, meta: Meta): string {
  const { value, taker } = exposure(job);
  const parts: string[] = [];
  if (job.pay !== null) {
    parts.push(
      taker === 'none'
        ? `The full ${money(job.pay)} median salary (${meta.payYear}) is still yours.`
        : `That share is worth about ${roughMoney((job.pay * value) / 100)} of the ${money(job.pay)} median salary in ${meta.payYear}.`,
    );
  }
  if (taker === 'robot') {
    parts.push(job.ai >= 1 ? `The share exposed to AI is ${percent(job.ai)}.` : 'Almost none of it is exposed to AI.');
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
      : job.ai >= 13
        ? {
            title: 'Get ahead with AI',
            text: 'Few people in this job are seen using AI yet, but it could help with part of the work. Try it on one routine task.',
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
            value < 13
              ? 'You are hard to replace. That is a good reason to open the pay conversation.'
              : 'We have no safer, better paid job to suggest, so the best move is a better price here.',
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
      const what = taker === 'robot' ? 'Robots can do' : 'AI can help with or take over';
      lines.push(`${what} ${percent(value)} of the work, worth ${roughMoney((job.pay * value) / 100)} of the pay.`);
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
  if (taker === 'none') return `Neither AI nor robots are close to doing my job (${name}). What about yours?`;
  if (taker === 'robot') return `Robots can already do ${percent(value)} of my job (${name}). What about yours?`;
  return `${percent(value)} of my job is exposed to AI (${name}). What about yours?`;
};

/** One line on how much to trust the AI number. */
export const agreementText: Record<Job['agreement'], string> = {
  close: 'Each study has its own scale, but all three rank this job in a similar place.',
  mixed: 'Each study has its own scale, and they rank this job in roughly similar places.',
  split: 'The three studies rank this job in very different places, so treat the number with care.',
};
