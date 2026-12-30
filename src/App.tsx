import { useCallback, useEffect, useRef, useState } from 'react';
import { type FigureHandle } from './components/Figure';
import { GateDialog } from './components/GateDialog';
import { Home, type HomeHandle } from './components/Home';
import { MethodDialog } from './components/MethodDialog';
import type { ListKind } from './components/Nav';
import { RankDialog } from './components/RankDialog';
import { Result } from './components/Result';
import { ShareDialog } from './components/ShareDialog';
import { planYear } from './config';
import { loadIndex, loadTasks, loadTitles } from './data/load';
import type { JobIndex, Task } from './data/types';
import { gate } from './lib/gate';
import { JobSearch, type Match } from './lib/search';
import { jobPath, readJob } from './lib/url';

type Dialog =
  | { kind: 'list'; list: ListKind; degree?: boolean }
  | { kind: 'share' }
  | { kind: 'method' }
  | { kind: 'gate'; title: string; action: string; proceed: () => void };

const TITLE = 'Is AI coming for my job?';

export function App() {
  const [index, setIndex] = useState<JobIndex | null>(null);
  const [search, setSearch] = useState<JobSearch | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<Match | null>(null);
  const [tasks, setTasks] = useState<Task[] | null | 'error'>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [open, setOpen] = useState(() => gate.read() === 'open');
  const openRef = useRef(open);
  openRef.current = open;
  const home = useRef<HomeHandle>(null);
  const figure = useRef<FigureHandle>(null);

  const job = view && index ? index.jobs[view.index] : null;
  // The task list arrives in one file per occupation group.
  useEffect(() => {
    document.title = job ? `${job.title}: ${TITLE}` : TITLE;
    if (!job) return;
    let live = true;
    setTasks(null);
    loadTasks(job).then(
      (t) => live && setTasks(t),
      () => live && setTasks('error'),
    );
    return () => {
      live = false;
    };
  }, [job]);

  const busy = useRef(false);
  const reveal = useCallback(
    async (match: Match, jobs: JobIndex['jobs']) => {
      if (busy.current) return; // a second click while the crowd is still falling apart
      setDialog(null);
      history.pushState(null, '', jobPath(jobs[match.index]));
      window.scrollTo({ top: 0 });
      if (home.current) {
        busy.current = true;
        setLeaving(true);
        await home.current.leave();
        setLeaving(false);
        busy.current = false;
      }
      setView(match);
    },
    [],
  );

  const pick = useCallback(
    (match: Match) => {
      if (!index) return;
      if (open) return void reveal(match, index.jobs);
      setDialog({
        kind: 'gate',
        title: `${match.label}: your result is ready`,
        action: 'Show my result',
        proceed: () => void reveal(match, index.jobs),
      });
    },
    [index, open, reveal],
  );

  useEffect(() => {
    let live = true;
    loadIndex().then(
      (data) => {
        if (!live) return;
        const s = new JobSearch(data.jobs);
        setIndex(data);
        setSearch(s);
        // Shared links go straight to the result, without a frame of the home page.
        const i = readJob(data.jobs);
        if (i >= 0 && openRef.current) setView({ index: i, label: data.jobs[i].title });
        loadTitles().then(
          (t) => s.addTitles(t),
          () => {}, // Search still knows the official titles and everyday words.
        );
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, []);

  // Shared links, and the browser's back and forward buttons.
  const pickRef = useRef(pick);
  pickRef.current = pick;
  useEffect(() => {
    if (!index) return;
    const sync = () => {
      const i = readJob(index.jobs);
      if (i < 0) return setView(null);
      const match = { index: i, label: index.jobs[i].title };
      if (openRef.current) setView((v) => (v?.index === i ? v : match));
      else pickRef.current(match);
    };
    sync();
    const moved = () => {
      setDialog(null);
      sync();
    };
    window.addEventListener('popstate', moved);
    return () => window.removeEventListener('popstate', moved);
  }, [index]);

  const goHome = () => {
    history.pushState(null, '', jobPath(null));
    window.scrollTo({ top: 0 });
    setView(null);
  };
  const list = (kind: ListKind) => index && setDialog({ kind: 'list', list: kind });
  const method = () => setDialog({ kind: 'method' });
  const close = () => setDialog(null);

  if (failed) {
    return (
      <main className="broken">
        <h1>The job data did not load</h1>
        <p>Check your connection, then try again.</p>
        <button type="button" className="primary" onClick={() => location.reload()}>
          Try again
        </button>
      </main>
    );
  }

  if (!index && new URLSearchParams(location.search).has('job')) {
    return (
      <main className="broken">
        <p role="status">Loading the result.</p>
      </main>
    );
  }

  return (
    <>
      {view && index && job ? (
        <Result
          figure={figure}
          index={index}
          search={search}
          current={view.index}
          name={view.label}
          tasks={tasks}
          onPick={pick}
          onHome={goHome}
          onList={list}
          onMethod={method}
          onShare={() => setDialog({ kind: 'share' })}
        />
      ) : (
        <Home ref={home} index={index} search={search} leaving={leaving} onPick={pick} onList={list} onMethod={method} />
      )}

      {dialog?.kind === 'list' && index && (
        <RankDialog
          key={dialog.list}
          kind={dialog.list}
          degree={dialog.degree}
          index={index}
          locked={!open}
          onClose={close}
          onOpen={(i) => {
            close();
            pick({ index: i, label: index.jobs[i].title });
          }}
          onUnlock={(degree, total) =>
            setDialog({
              kind: 'gate',
              title: `The ${planYear()} list is ready`,
              action: `Show all ${total} jobs`,
              proceed: () => setDialog({ kind: 'list', list: 'next', degree }),
            })
          }
        />
      )}
      {dialog?.kind === 'gate' && (
        <GateDialog
          title={dialog.title}
          action={dialog.action}
          onClose={close}
          onOpen={() => {
            setOpen(true);
            dialog.proceed();
          }}
        />
      )}
      {dialog?.kind === 'share' && view && job && (
        <ShareDialog job={job} name={view.label} scene={figure.current?.scene() ?? null} onClose={close} />
      )}
      {dialog?.kind === 'method' && index && <MethodDialog meta={index.meta} onClose={close} />}
    </>
  );
}
