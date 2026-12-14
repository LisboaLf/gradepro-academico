import type { DayOfWeek, SlotType, TimeSlot } from '../types';
import { uid } from './semesterUtils';

const DAY_ALIASES: Record<string, DayOfWeek> = {
  SEG: 'SEG',
  SEGUNDA: 'SEG',
  '2A': 'SEG',
  MON: 'SEG',
  TER: 'TER',
  TERCA: 'TER',
  TERÇA: 'TER',
  '3A': 'TER',
  TUE: 'TER',
  QUA: 'QUA',
  QUARTA: 'QUA',
  '4A': 'QUA',
  WED: 'QUA',
  QUI: 'QUI',
  QUINTA: 'QUI',
  '5A': 'QUI',
  THU: 'QUI',
  SEX: 'SEX',
  SEXTA: 'SEX',
  '6A': 'SEX',
  FRI: 'SEX',
  SAB: 'SAB',
  SABADO: 'SAB',
  SÁBADO: 'SAB',
  SÁB: 'SAB',
  SAT: 'SAB',
};

function normalizeDay(token: string): DayOfWeek | null {
  const clean = token
    .trim()
    .toUpperCase()
    .replace(/-FEIRA$/i, '');
  return DAY_ALIASES[clean] ?? null;
}

function parseClock(raw: string): number | null {
  const clean = raw.trim().toLowerCase().replace('h', ':');
  const m = clean.match(/^(\d{1,2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const mins = m[2] ? parseInt(m[2], 10) : 0;
  if (Number.isNaN(h) || Number.isNaN(mins) || h < 0 || h > 23 || mins < 0 || mins > 59) {
    return null;
  }
  return h * 60 + mins;
}

function detectType(text: string): SlotType | undefined {
  const lower = text.toLowerCase();
  if (/\b(lab|laborat[oó]rio)\b/.test(lower)) return 'Lab';
  if (/\b(pr[aá]t|pr[aá]tica|exerc)\b/.test(lower)) return 'Prática';
  if (/\b(te[oó]r|te[oó]rica)\b/.test(lower)) return 'Teórica';
  return undefined;
}

export function findInternalOverlaps(slots: TimeSlot[]): [TimeSlot, TimeSlot][] {
  const overlaps: [TimeSlot, TimeSlot][] = [];
  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (a.day === b.day && a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes) {
        overlaps.push([a, b]);
      }
    }
  }
  return overlaps;
}

export interface ParsedSlotsResult {
  slots: TimeSlot[];
  errors: string[];
  hasInternalOverlap: boolean;
}

/**
 * Parses quick text schedules such as:
 * - "TER 10-12, QUI 10-12, QUI 13-15"
 * - "SEG 08:00-10:00; QUA 08:00-10:00 (Lab)"
 * - "Terça 10h-12h / Quinta 10h-12h + 13h-15h"
 */
export function parseQuickSlots(input: string): ParsedSlotsResult {
  const trimmed = input.trim();
  if (!trimmed) {
    return { slots: [], errors: [], hasInternalOverlap: false };
  }

  // Split by comma, semicolon, slash, or newline
  const rawChunks = trimmed
    .split(/[,;\n/]+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const slots: TimeSlot[] = [];
  const errors: string[] = [];
  let lastDay: DayOfWeek | null = null;

  for (const chunk of rawChunks) {
    // Support '+' inside the same chunk for same-day blocks like "QUI 10-12 + 13-15"
    const subParts = chunk
      .split(/\+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const part of subParts) {
      const type = detectType(part);
      // Remove optional parenthesized or trailing type labels before matching day & time
      const stripped = part
        .replace(/\(([^)]+)\)/g, ' ')
        .replace(/\b(te[oó]rica|pr[aá]tica|lab|laborat[oó]rio)\b/gi, ' ')
        .trim();

      // Match: optional day + start + dash/en-dash/to + end
      const match = stripped.match(
        /^(?:([A-Za-zÀ-ÿ0-9-]+)\s+)?(\d{1,2}(?:[:h]\d{2}|h)?)\s*[-–—aà]+\s*(\d{1,2}(?:[:h]\d{2}|h)?)$/i
      );

      if (!match) {
        errors.push(`Não foi possível interpretar: "${part}"`);
        continue;
      }

      const dayToken = match[1];
      let day: DayOfWeek | null = dayToken ? normalizeDay(dayToken) : lastDay;

      if (dayToken && !day) {
        errors.push(`Dia inválido em "${part}". Use SEG, TER, QUA, QUI, SEX ou SAB.`);
        continue;
      }
      if (!day) {
        errors.push(`Informe o dia da semana em "${part}".`);
        continue;
      }

      const startMinutes = parseClock(match[2]);
      const endMinutes = parseClock(match[3]);

      if (startMinutes === null || endMinutes === null) {
        errors.push(`Horário inválido em "${part}".`);
        continue;
      }

      if (endMinutes <= startMinutes) {
        errors.push(`Horário final deve ser maior que o inicial em "${part}".`);
        continue;
      }

      lastDay = day;
      slots.push({
        id: uid('slot'),
        day,
        startMinutes,
        endMinutes,
        type: type ?? 'Teórica',
      });
    }
  }

  const overlaps = findInternalOverlaps(slots);
  return {
    slots,
    errors,
    hasInternalOverlap: overlaps.length > 0,
  };
}
