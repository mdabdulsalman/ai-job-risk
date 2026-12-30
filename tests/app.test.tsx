import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { index, jobs, tasks } from './fixtures';

// jsdom has no WebGL, so these tests also cover the path without it.
const gate = vi.hoisted(() => ({ on: false }));
vi.mock('../src/config', async (load) => {
  const real = await load<typeof import('../src/config')>();
  return { ...real, config: { ...real.config, xHandle: 'someone', get gate() { return gate.on; } } };
});

beforeEach(() => {
  history.replaceState(null, '', '/');
  localStorage.clear();
  gate.on = false;
  window.scrollTo = vi.fn() as never;
  Element.prototype.scrollIntoView = vi.fn();
  HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as never;
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url.includes('jobs.json') ? index : url.includes('titles.json') ? {} : Object.fromEntries(jobs.map((j) => [j.id, tasks]));
    return new Response(JSON.stringify(body));
  }));
});
afterEach(cleanup);

const start = async () => {
  const { App } = await import('../src/App');
  render(<App />);
  await waitFor(() => expect(screen.getByRole('button', { name: 'Programmer' }).hasAttribute('disabled')).toBe(false));
  return userEvent.setup();
};

it('goes from typing a job to its result and report', async () => {
  const user = await start();
  await user.type(screen.getByRole('combobox', { name: 'Your job' }), 'I am a nurse{Enter}');
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain('6% of this job');
  expect(location.search).toBe('?job=registered-nurses');
  expect(await screen.findByText('3 of 5 tasks are already going')).toBeTruthy();
});

it('moves through suggestions with the arrow keys', async () => {
  const user = await start();
  const box = screen.getByRole('combobox', { name: 'Your job' });
  await user.type(box, 'programmer');
  await user.keyboard('{ArrowDown}');
  expect(screen.getAllByRole('option')[0].getAttribute('aria-selected')).toBe('true');
  await user.keyboard('{Escape}');
  expect(screen.queryAllByRole('option')).toHaveLength(0);
});

it('explains itself when nothing matches', async () => {
  const user = await start();
  const box = screen.getByRole('combobox', { name: 'Your job' });
  await user.type(box, 'zzzzqqq{Enter}');
  expect(screen.getByRole('status').textContent).toContain('No job matches that');
  await user.clear(box);
  await user.type(box, 'student');
  expect(screen.getByRole('status').textContent).toContain('Not a job yet');
});

it('opens a job from a list and compares it with another', async () => {
  const user = await start();
  await user.click(screen.getByRole('button', { name: /Highest risk/ }));
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /Computer Programmers/ }));
  await screen.findByRole('heading', { level: 1 });
  await user.type(screen.getByRole('combobox', { name: 'Job to compare with' }), 'electrician{Enter}');
  const row = within(screen.getByRole('table')).getByRole('row', { name: /Exposed to AI/ });
  expect(within(row).getAllByRole('cell').map((c) => [c.textContent, c.className])).toEqual([['75%', ''], ['0%', 'better']]);
});

it('shows each study, its weight and the government rating', async () => {
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Programmer' }));
  const panel = within(await screen.findByRole('region', { name: 'Where the AI number comes from' }));
  expect(panel.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
    'Study APeople already use AI for it, counts for 50%90%',
    'Study BPeople already use AI for it, counts for 25%40%',
    'Study CAI could do it, counts for 25%80%',
  ]);
  expect(panel.getByText(/very different places/)).toBeTruthy();
  expect(panel.getByText(/Bureau of Labor Statistics rates/).textContent).toContain('very high');
});

it('starts the where-to-go list with jobs that need a degree', async () => {
  const user = await start();
  await user.click(screen.getByRole('button', { name: /Where to go in/ }));
  const dialog = within(screen.getByRole('dialog'));
  expect(dialog.getByRole('button', { name: 'With a degree' }).getAttribute('aria-pressed')).toBe('true');
  expect(dialog.getAllByRole('listitem')[0].textContent).toContain('Registered Nurses');
});

it('goes back home with the browser button', async () => {
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Programmer' }));
  await waitFor(() => expect(location.search).toBe('?job=computer-programmers'));
  history.back();
  expect(await screen.findByRole('button', { name: 'Check' })).toBeTruthy();
});

it('opens shared links directly', async () => {
  history.replaceState(null, '', '/?job=electricians');
  const { App } = await import('../src/App');
  render(<App />);
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain('0% of this job. Nothing is close to taking it.');
});

it('says so when the data does not load', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
  const { App } = await import('../src/App');
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'The job data did not load' })).toBeTruthy();
});

it('holds the result behind the gate when it is on', async () => {
  gate.on = true;
  const user = await start();
  await user.click(screen.getByRole('button', { name: 'Programmer' }));
  const dialog = screen.getByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: 'Show my result' }));
  expect(within(dialog).getByRole('alert').textContent).toBe('Paste the link first.');
  await user.type(within(dialog).getByRole('textbox', { name: 'Post link' }), 'https://x.com/a/status/1{Enter}');
  const follow = within(screen.getByRole('dialog')).getByRole('link', { name: 'Follow @someone' });
  follow.addEventListener('click', (e) => e.preventDefault());
  await user.click(follow);
  await user.click(screen.getByRole('button', { name: 'Show my result' }));
  expect((await screen.findByRole('heading', { level: 1 })).textContent).toContain('75% of this job');
  expect(localStorage.getItem('ai-job-risk-gate')).toBe('open');
});
