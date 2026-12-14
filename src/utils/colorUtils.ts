export interface CourseColorTheme {
  bg: string;
  border: string;
  text: string;
  dot: string;
}

const PALETTE: CourseColorTheme[] = [
  {
    bg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
    border: 'border-indigo-500/45 dark:border-indigo-400/50',
    text: 'text-indigo-900 dark:text-indigo-100',
    dot: 'bg-indigo-500',
  },
  {
    bg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    border: 'border-emerald-500/45 dark:border-emerald-400/50',
    text: 'text-emerald-900 dark:text-emerald-100',
    dot: 'bg-emerald-500',
  },
  {
    bg: 'bg-sky-500/15 dark:bg-sky-500/20',
    border: 'border-sky-500/45 dark:border-sky-400/50',
    text: 'text-sky-900 dark:text-sky-100',
    dot: 'bg-sky-500',
  },
  {
    bg: 'bg-amber-500/15 dark:bg-amber-500/20',
    border: 'border-amber-500/45 dark:border-amber-400/50',
    text: 'text-amber-900 dark:text-amber-100',
    dot: 'bg-amber-500',
  },
  {
    bg: 'bg-violet-500/15 dark:bg-violet-500/20',
    border: 'border-violet-500/45 dark:border-violet-400/50',
    text: 'text-violet-900 dark:text-violet-100',
    dot: 'bg-violet-500',
  },
  {
    bg: 'bg-teal-500/15 dark:bg-teal-500/20',
    border: 'border-teal-500/45 dark:border-teal-400/50',
    text: 'text-teal-900 dark:text-teal-100',
    dot: 'bg-teal-500',
  },
  {
    bg: 'bg-fuchsia-500/15 dark:bg-fuchsia-500/20',
    border: 'border-fuchsia-500/45 dark:border-fuchsia-400/50',
    text: 'text-fuchsia-900 dark:text-fuchsia-100',
    dot: 'bg-fuchsia-500',
  },
  {
    bg: 'bg-orange-500/15 dark:bg-orange-500/20',
    border: 'border-orange-500/45 dark:border-orange-400/50',
    text: 'text-orange-900 dark:text-orange-100',
    dot: 'bg-orange-500',
  },
  {
    bg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    border: 'border-cyan-500/45 dark:border-cyan-400/50',
    text: 'text-cyan-900 dark:text-cyan-100',
    dot: 'bg-cyan-500',
  },
  {
    bg: 'bg-pink-500/15 dark:bg-pink-500/20',
    border: 'border-pink-500/45 dark:border-pink-400/50',
    text: 'text-pink-900 dark:text-pink-100',
    dot: 'bg-pink-500',
  },
  {
    bg: 'bg-lime-500/15 dark:bg-lime-500/20',
    border: 'border-lime-500/45 dark:border-lime-400/50',
    text: 'text-lime-900 dark:text-lime-100',
    dot: 'bg-lime-500',
  },
  {
    bg: 'bg-blue-500/15 dark:bg-blue-500/20',
    border: 'border-blue-500/45 dark:border-blue-400/50',
    text: 'text-blue-900 dark:text-blue-100',
    dot: 'bg-blue-500',
  },
];

export function getCourseColor(courseCode: string, indexHint?: number): CourseColorTheme {
  if (typeof indexHint === 'number' && indexHint >= 0) {
    return PALETTE[indexHint % PALETTE.length];
  }
  let hash = 0;
  for (let i = 0; i < courseCode.length; i++) {
    hash = (hash * 31 + courseCode.charCodeAt(i)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}
