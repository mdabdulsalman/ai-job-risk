import { config } from '../config';

type State = '' | 'link' | 'open';
const KEY = 'ai-job-risk-gate';

const POST = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/\w+\/(?:web\/)?status\/\d+/i;

export const isPostLink = (value: string) => POST.test(value.trim());

/** Private windows can refuse storage. The gate then simply forgets between visits. */
export const gate = {
  read(): State {
    if (!config.gate) return 'open';
    try {
      const v = localStorage.getItem(KEY);
      return v === 'link' || v === 'open' ? v : '';
    } catch {
      return '';
    }
  },
  write(state: State) {
    try {
      localStorage.setItem(KEY, state);
    } catch {
      /* nothing to remember it with */
    }
  },
};
