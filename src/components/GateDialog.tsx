import { type FormEvent, useEffect, useRef, useState } from 'react';
import { config } from '../config';
import { gate, isPostLink } from '../lib/gate';
import { Modal } from './Modal';

interface Props {
  title: string;
  action: string;
  onOpen: () => void;
  onClose: () => void;
}

/** Optional "share first" window. Off unless VITE_GATE and VITE_X_HANDLE are set. */
export function GateDialog({ title, action, onOpen, onClose }: Props) {
  const [step, setStep] = useState(gate.read() === 'link' ? 2 : 1);
  const [error, setError] = useState('');
  const [visited, setVisited] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const open = useRef(onOpen);
  open.current = onOpen;

  useEffect(() => {
    if (!visited) return;
    // Back from X: carry on without another tap.
    const back = () => document.visibilityState === 'visible' && open.current();
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [visited]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = input.current?.value ?? '';
    if (!isPostLink(v)) {
      setError(v.trim() ? 'That is not a link to an X post.' : 'Paste the link first.');
      input.current?.focus();
      return;
    }
    gate.write('link');
    setStep(2);
  };

  if (step === 1) {
    return (
      <Modal title={title} onClose={onClose} className="small">
        <p>Paste the link of the X post that brought you here.</p>
        <form className="gate" noValidate onSubmit={submit}>
          <input
            ref={input}
            className="boxed"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            aria-label="Post link"
            aria-describedby="gate-error"
            placeholder="https://x.com/.../status/..."
          />
          <button className="primary">{action}</button>
        </form>
        <p id="gate-error" className="error" role="alert">
          {error}
        </p>
        <p>On X, press Share, then Copy link.</p>
      </Modal>
    );
  }
  return (
    <Modal title="One follow and you see it" onClose={onClose} className="small">
      <p>Follow @{config.xHandle} on X, then come back here.</p>
      <div className="actions">
        <a
          className="primary"
          href={`https://x.com/intent/follow?screen_name=${encodeURIComponent(config.xHandle)}`}
          target="_blank"
          rel="noopener"
          onClick={() => {
            gate.write('open');
            setVisited(true);
          }}
        >
          Follow @{config.xHandle}
        </a>
        {visited && (
          <button type="button" className="outline" onClick={onOpen}>
            {action}
          </button>
        )}
      </div>
    </Modal>
  );
}
