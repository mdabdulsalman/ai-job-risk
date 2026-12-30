const env = import.meta.env;

const handle = (env.VITE_X_HANDLE ?? '').trim().replace(/^@/, '');

export const config = {
  name: 'AI Job Risk',
  siteUrl: (env.VITE_SITE_URL ?? '').trim(),
  xHandle: handle,
  /** The gate needs an account to follow, so it stays off until one is set. */
  gate: env.VITE_GATE === 'link' && handle !== '',
};

/** The year people are planning for: from July on, that is next year. */
export function planYear(now = new Date()): number {
  return now.getMonth() >= 6 ? now.getFullYear() + 1 : now.getFullYear();
}

/** Jobs offered as one-tap examples on the home page. */
export const POPULAR: [label: string, id: string][] = [
  ['Programmer', '15-1251'],
  ['Teacher', '25-2021'],
  ['Nurse', '29-1141'],
  ['Truck driver', '53-3032'],
  ['Accountant', '13-2011'],
  ['Designer', '27-1024'],
  ['Cashier', '41-2011'],
  ['Lawyer', '23-1011'],
];
