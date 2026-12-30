const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export const count = (n: number) => whole.format(n);
export const money = (n: number) => `$${whole.format(n)}`;
export const percent = (n: number) => `${Math.round(n)}%`;

/** Rounds to the nearest hundred dollars, so derived sums do not look more exact than they are. */
export const roughMoney = (n: number) => money(Math.round(n / 100) * 100);
export const lowerFirst = (s: string) => (/^[A-Z][a-z ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
