import type { DayOfWeek } from '../types';

export const DAY_ORDER: DayOfWeek[] = ['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'];

export const DAY_LABELS: Record<DayOfWeek, string> = {
  SEG: 'Segunda',
  TER: 'Terça',
  QUA: 'Quarta',
  QUI: 'Quinta',
  SEX: 'Sexta',
  SAB: 'Sábado',
};

export const DAY_SHORT_LABELS: Record<DayOfWeek, string> = {
  SEG: 'Seg',
  TER: 'Ter',
  QUA: 'Qua',
  QUI: 'Qui',
  SEX: 'Sex',
  SAB: 'Sáb',
};

export function formatMinutes(mins: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, Math.round(mins)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(mins: number): string {
  if (mins <= 0) return '0min';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}

export function parseTimeToMinutes(str: string): number | null {
  const match = str.trim().match(/^(\d{1,2})(?::|h)?(\d{2})?$/i);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = match[2] ? parseInt(match[2], 10) : 0;
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function nextTermCode(termCode: string): string {
  const match = termCode.trim().match(/^(\d{4})\.([12])$/);
  if (match) {
    const year = parseInt(match[1], 10);
    const half = parseInt(match[2], 10);
    return half === 1 ? `${year}.2` : `${year + 1}.1`;
  }
  const numMatch = termCode.trim().match(/^(\d+)$/);
  if (numMatch) {
    return String(parseInt(numMatch[1], 10) + 1);
  }
  return `${termCode}+1`;
}

export function uid(prefix = 'id'): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}
