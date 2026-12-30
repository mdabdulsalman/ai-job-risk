import type { Job, JobIndex, Task, TitleMap } from './types';

const url = (path: string) => `${import.meta.env.BASE_URL}data/${path}`;

async function json<T>(path: string): Promise<T> {
  const res = await fetch(url(path));
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json() as Promise<T>;
}

export const loadIndex = () => json<JobIndex>('jobs.json');
export const loadTitles = () => json<TitleMap>('titles.json');

const groups = new Map<string, Promise<Record<string, Task[]>>>();

/** Tasks live in one small file per occupation group, so a result only downloads what it shows. */
export async function loadTasks(job: Job): Promise<Task[]> {
  const group = job.id.slice(0, 2);
  let file = groups.get(group);
  if (!file) {
    file = json<Record<string, Task[]>>(`tasks/${group}.json`);
    groups.set(group, file);
    file.catch(() => groups.delete(group));
  }
  return (await file)[job.id] ?? [];
}
