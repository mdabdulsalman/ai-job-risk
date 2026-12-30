import { planYear } from '../config';

export type ListKind = 'risk' | 'safe' | 'next';

interface Props {
  onOpen: (kind: ListKind) => void;
  onHome?: () => void;
}

export function Nav({ onOpen, onHome }: Props) {
  return (
    <header className="bar">
      {onHome ? (
        <button type="button" className="wordmark" onClick={onHome}>
          Is AI coming for my job?
        </button>
      ) : (
        <span />
      )}
      <nav aria-label="Job lists">
        <button type="button" onClick={() => onOpen('risk')}>
          Highest risk<span className="wide"> jobs</span>
        </button>
        <button type="button" onClick={() => onOpen('safe')}>
          Safest<span className="wide"> jobs</span>
        </button>
        <button type="button" className="strong" aria-label={`Where to go in ${planYear()}`} onClick={() => onOpen('next')}>
          <span className="wide">Where to go in </span>
          {planYear()}
        </button>
      </nav>
    </header>
  );
}
