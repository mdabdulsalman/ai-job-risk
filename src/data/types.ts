export interface Job {
  /** Six digit SOC 2018 code, for example 15-1251. */
  id: string;
  slug: string;
  title: string;
  /** Share of the job, 0 to 100, that AI is already observed doing. */
  ai: number;
  /** Share of the job, 0 to 100, that robots can do in places made for people. */
  robot: number;
  /** The same, counting work that robots only do in fenced or purpose-built cells. */
  robotBuilt: number;
  /** Median yearly pay in US dollars. */
  pay: number | null;
  /** People employed in the US. */
  people: number | null;
  /** Projected employment change over the projection decade, in percent. */
  growth: number | null;
  /** Average openings a year. */
  openings: number | null;
  /** Hiring outlook is better than average. */
  hot: boolean;
  /** Most people in the job say it needs a bachelor's degree or more. */
  degree: boolean | null;
  /** Overall outlook, 0 to 10. */
  score: number;
  /** What the job needs from a person: name and importance 0 to 100. */
  strengths: [string, number][];
  /** Indexes of related jobs that are both less exposed and better paid. */
  safer: number[];
}

export interface Source {
  name: string;
  detail: string;
  url: string;
}

export interface Meta {
  built: string;
  payYear: number;
  medianPay: number;
  /** Null while the figures come from the stand-in source, which has no growth rates. */
  averageGrowth: number | null;
  /** What `hot` means with the current source, for use in a sentence. */
  hiring: string;
  projectionEnd: number;
  sources: Source[];
}

export interface JobIndex {
  meta: Meta;
  jobs: Job[];
}

export interface Task {
  /** Short wording for lists. */
  short: string;
  /** Full official wording, when it differs from the short one. */
  full?: string;
  /** How much of the task AI is observed doing, 0 to 100. */
  ai: number;
  /** True when a robot sold today can do it. */
  robot: boolean;
}

/** Everyday and official alternate titles, each pointing at job indexes. */
export type TitleMap = Record<string, number[]>;
