import { config } from '../config';
import type { Job } from '../data/types';

/** Results live at ?job=slug, which needs no server rules on any static host. */
export const readJob = (jobs: Job[], search = location.search): number => {
  const slug = new URLSearchParams(search).get('job');
  return slug ? jobs.findIndex((j) => j.slug === slug) : -1;
};

export const jobPath = (job: Job | null) => (job ? `?job=${job.slug}` : location.pathname);

export const siteUrl = () => (config.siteUrl || location.origin + location.pathname).replace(/index\.html$/, '');

export const shareUrl = (job: Job) => `${siteUrl()}?job=${job.slug}`;
