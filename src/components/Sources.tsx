import type { Meta } from '../data/types';

export function Sources({ meta, onMethod }: { meta: Meta | null; onMethod: () => void }) {
  return (
    <p className="sources">
      {meta && (
        <>
          Data:{' '}
          {[...meta.measures, ...meta.sources].map((s, i) => (
            <span key={s.url}>
              {i > 0 && ', '}
              <a href={s.url} target="_blank" rel="noopener">
                {s.name}
              </a>
            </span>
          ))}
          .{' '}
        </>
      )}
      <button type="button" className="link" onClick={onMethod}>
        How the numbers work
      </button>
    </p>
  );
}
