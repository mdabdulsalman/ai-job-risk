import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import type { JobSearch, Match } from '../lib/search';

interface Props {
  search: JobSearch | null;
  /** Text shown while nobody is typing. */
  value: string;
  label: string;
  placeholder: string;
  onPick: (match: Match) => void;
  button?: string;
  autoFocus?: boolean;
}

/** Search box with suggestions. Enter takes the highlighted suggestion, or the best one. */
export function JobInput({ search, value, label, placeholder, onPick, button, autoFocus }: Props) {
  const [text, setText] = useState(value);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [note, setNote] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLFormElement>(null);
  const id = useId();

  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (autoFocus && window.innerWidth > 800) input.current?.focus({ preventScroll: true });
  }, [autoFocus]);

  const matches = open && search ? search.find(text) : [];

  const close = () => {
    setOpen(false);
    setActive(-1);
    setNote('');
  };
  const pick = (m: Match) => {
    close();
    setText(m.label);
    input.current?.blur();
    onPick(m);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return input.current?.focus();
    if (!search) return setNote('Still loading the jobs. Try again in a second.');
    const m = (active >= 0 && matches[active]) || search.find(text)[0];
    if (m) return pick(m);
    setOpen(true);
    setNote(search.reply(text) ?? 'No job matches that. Try a simpler word, such as "nurse" or "driver".');
  };

  const keys = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      if (open) e.preventDefault();
      close();
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && matches.length) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((a) => (a < 0 && step < 0 ? matches.length - 1 : (a + step + matches.length) % matches.length));
    }
  };

  const said = open ? (search?.reply(text) ?? note) : note;
  return (
    <form
      ref={root}
      className="job-input"
      role="search"
      onSubmit={submit}
      onBlur={(e) => !root.current?.contains(e.relatedTarget) && close()}
    >
      <div className="field">
        <input
          ref={input}
          className={text.length > 26 ? 'longest' : text.length > 17 ? 'long' : ''}
          type="text"
          role="combobox"
          aria-label={label}
          aria-autocomplete="list"
          aria-expanded={matches.length > 0}
          aria-controls={`${id}-list`}
          aria-activedescendant={active >= 0 && matches[active] ? `${id}-${active}` : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={placeholder}
          value={text}
          onFocus={(e) => e.target.select()}
          onKeyDown={keys}
          onChange={(e) => {
            setText(e.target.value);
            setOpen(true);
            setActive(-1);
            setNote('');
          }}
        />
        {button && <button className="primary">{button}</button>}
      </div>
      {matches.length > 0 && (
        <ul className="suggestions" id={`${id}-list`} role="listbox" aria-label="Matching jobs">
          {matches.map((m, i) => (
            <li
              key={m.index}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              // Keeps focus in the box, so the list does not close before the click lands.
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => pick(m)}
            >
              {m.label}
              {search && m.label !== search.title(m.index) && <small>{search.title(m.index)}</small>}
            </li>
          ))}
        </ul>
      )}
      <p className={said ? 'suggestions note' : 'sr-only'} role="status">
        {said}
      </p>
    </form>
  );
}
