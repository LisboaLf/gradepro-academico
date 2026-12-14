import { describe, expect, it } from 'vitest';
import type { BlockedSlot, ClassOffer } from '../../types';
import {
  computeScheduleMetrics,
  detectScheduleConflicts,
  offersConflict,
  slotsOverlap,
  solveSchedules,
} from '../scheduleSolver';

function offer(
  id: string,
  courseCode: string,
  name: string,
  blocks: [
    'SEG' | 'TER' | 'QUA' | 'QUI' | 'SEX' | 'SAB',
    number,
    number
  ][]
): ClassOffer {
  return {
    id,
    courseCode,
    name,
    active: true,
    slots: blocks.map(([day, sh, eh], idx) => ({
      id: `${id}-s${idx}`,
      day,
      startMinutes: sh * 60,
      endMinutes: eh * 60,
      type: 'Teórica',
    })),
  };
}

describe('scheduleSolver', () => {
  it('detects overlap accurately and treats adjacent slots as non-conflicting', () => {
    expect(
      slotsOverlap(
        { day: 'QUI', startMinutes: 10 * 60, endMinutes: 12 * 60 },
        { day: 'QUI', startMinutes: 12 * 60, endMinutes: 14 * 60 }
      )
    ).toBe(false);

    expect(
      slotsOverlap(
        { day: 'QUI', startMinutes: 10 * 60, endMinutes: 12 * 60 },
        { day: 'QUI', startMinutes: 11 * 60, endMinutes: 13 * 60 }
      )
    ).toBe(true);
  });

  it('treats an atomic multi-block offer (with 2 non-contiguous blocks on the same day) as one unit', () => {
    // EEL410 Turma A: TER 10-12, QUI 10-12, QUI 13-15
    const eel410A = offer('o1', 'EEL410', 'Turma A', [
      ['TER', 10, 12],
      ['QUI', 10, 12],
      ['QUI', 13, 15],
    ]);
    // Another course colliding ONLY on QUI 13-15
    const eel580B = offer('o2', 'EEL580', 'Turma B', [
      ['TER', 13, 15],
      ['QUI', 13, 15],
    ]);

    expect(offersConflict(eel410A, eel580B)).toBe(true);

    const conflicts = detectScheduleConflicts(
      [
        { courseCode: 'EEL410', offer: eel410A },
        { courseCode: 'EEL580', offer: eel580B },
      ],
      []
    );
    expect(conflicts.conflicts).toHaveLength(1);
    expect(conflicts.conflicts[0].day).toBe('QUI');
    expect(conflicts.conflicts[0].overlapStart).toBe(13 * 60);
    expect(conflicts.conflicts[0].overlapEnd).toBe(15 * 60);
  });

  it('computes gaps between non-contiguous blocks on the same day', () => {
    const eel410A = offer('o1', 'EEL410', 'Turma A', [
      ['TER', 10, 12],
      ['QUI', 10, 12],
      ['QUI', 13, 15], // 1h gap after 12:00
    ]);
    const metrics = computeScheduleMetrics([eel410A]);
    expect(metrics.daysCount).toBe(2);
    expect(metrics.gapMinutes).toBe(60);
    expect(metrics.totalClassMinutes).toBe(360);
  });

  it('respects blocked slots and optimizes idle gaps & days', () => {
    const c1A = offer('c1A', 'C1', 'T1', [['SEG', 8, 10], ['QUA', 8, 10]]);
    const c1B = offer('c1B', 'C1', 'T2', [['TER', 14, 16], ['QUI', 14, 16]]);
    const c2A = offer('c2A', 'C2', 'T1', [['SEG', 10, 12], ['QUA', 10, 12]]); // adjacent to c1A (0 gap, 2 days!)
    const c2B = offer('c2B', 'C2', 'T2', [['SEG', 14, 16], ['SEX', 14, 16]]); // 4h gap + extra day

    const blocked: BlockedSlot[] = [
      { id: 'b1', day: 'TER', startMinutes: 13 * 60, endMinutes: 17 * 60, label: 'Estágio' },
    ];

    const res = solveSchedules({
      candidates: [
        { courseCode: 'C1', priority: 'required' },
        { courseCode: 'C2', priority: 'required' },
      ],
      classOffers: [c1A, c1B, c2A, c2B],
      blockedSlots: blocked,
      preferences: {
        respectBlockedSlots: true,
        minimizeGaps: true,
        minimizeDays: true,
        mode: 'zero_conflicts',
      },
    });

    expect(res.solutions.length).toBeGreaterThan(0);
    // Best solution must pick c1A + c2A (0 gap, 2 days, avoids blocked TER 13-17)
    const best = res.solutions[0];
    const pickedIds = best.assignments.map((a) => a.offer.id).sort();
    expect(pickedIds).toEqual(['c1A', 'c2A']);
    expect(best.metrics.gapMinutes).toBe(0);
    expect(best.metrics.daysCount).toBe(2);
  });

  it('finds maximum non-conflicting subset and reports bottleneck in max_courses mode', () => {
    const c1 = offer('c1', 'C1', 'T1', [['SEG', 8, 10]]);
    const c2 = offer('c2', 'C2', 'T1', [['SEG', 10, 12]]);
    const c3 = offer('c3', 'C3', 'T1', [['SEG', 8, 10]]); // clashes with c1

    // zero_conflicts fails when all 3 are required
    const zeroRes = solveSchedules({
      candidates: [
        { courseCode: 'C1', priority: 'required' },
        { courseCode: 'C2', priority: 'required' },
        { courseCode: 'C3', priority: 'required' },
      ],
      classOffers: [c1, c2, c3],
      blockedSlots: [],
      preferences: {
        respectBlockedSlots: true,
        minimizeGaps: true,
        minimizeDays: true,
        mode: 'zero_conflicts',
      },
    });
    expect(zeroRes.solutions).toHaveLength(0);
    expect(zeroRes.bottlenecks.length).toBeGreaterThan(0);

    // max_courses finds 2 courses (e.g., C1+C2 or C2+C3)
    const maxRes = solveSchedules({
      candidates: [
        { courseCode: 'C1', priority: 'required' },
        { courseCode: 'C2', priority: 'required' },
        { courseCode: 'C3', priority: 'required' },
      ],
      classOffers: [c1, c2, c3],
      blockedSlots: [],
      preferences: {
        respectBlockedSlots: true,
        minimizeGaps: true,
        minimizeDays: true,
        mode: 'max_courses',
      },
    });
    expect(maxRes.solutions.length).toBeGreaterThan(0);
    expect(maxRes.solutions[0].assignments).toHaveLength(2);
    expect(maxRes.solutions[0].droppedCourses).toHaveLength(1);
  });

  it('computes difficulty metrics and orders options from easiest to hardest while respecting priorities first', () => {
    const reqEasy = offer('req-e', 'REQ', 'T1', [['SEG', 8, 10]]);
    const optHard = offer('opt-h', 'OPT_HARD', 'T1', [['TER', 8, 10]]);
    const optMedium = offer('opt-m', 'OPT_MED', 'T1', [['QUA', 8, 10]]);
    const optEasy = offer('opt-e', 'OPT_EASY', 'T1', [['QUI', 8, 10]]);

    const res = solveSchedules({
      candidates: [
        { courseCode: 'REQ', priority: 'required', difficulty: 4 },
        { courseCode: 'OPT_HARD', priority: 'optional', difficulty: 5 },
        { courseCode: 'OPT_MED', priority: 'optional', difficulty: 3 },
        { courseCode: 'OPT_EASY', priority: 'optional', difficulty: 1 },
      ],
      classOffers: [reqEasy, optHard, optMedium, optEasy],
      blockedSlots: [],
      preferences: {
        respectBlockedSlots: true,
        minimizeGaps: true,
        minimizeDays: true,
        mode: 'zero_conflicts',
        balanceDifficulty: true,
        maxHardCourses: 1, // REQ is already 4★, so OPT_HARD (5★) must be avoided!
        targetMaxCourses: 3, // REQ + 2 optionals -> must pick OPT_EASY + OPT_MED
        sortByDifficulty: true,
      },
    });

    expect(res.solutions.length).toBeGreaterThan(0);
    // First option must include REQ (required priority first) + OPT_EASY + OPT_MED (easiest subset)
    const firstCodes = res.solutions[0].assignments.map((a) => a.courseCode).sort();
    expect(firstCodes).toEqual(['OPT_EASY', 'OPT_MED', 'REQ']);
    expect(res.solutions[0].metrics.hardCoursesCount).toBe(1);
    expect(res.solutions[0].metrics.totalDifficulty).toBe(8);
    expect(res.solutions[0].metrics.averageDifficulty).toBe(2.7);
  });

  it('ranks equal-count schedules strictly from lowest average difficulty to highest', () => {
    const req = offer('r1', 'REQ', 'T1', [['SEG', 8, 10]]);
    // Two mutually exclusive optional courses: A (5★) and B (1★)
    const optA = offer('oA', 'OPT_A', 'T1', [['TER', 8, 10]]);
    const optB = offer('oB', 'OPT_B', 'T1', [['TER', 8, 10]]);

    const res = solveSchedules({
      candidates: [
        { courseCode: 'REQ', priority: 'required', difficulty: 3 },
        { courseCode: 'OPT_A', priority: 'optional', difficulty: 5 },
        { courseCode: 'OPT_B', priority: 'optional', difficulty: 1 },
      ],
      classOffers: [req, optA, optB],
      blockedSlots: [],
      preferences: {
        respectBlockedSlots: true,
        minimizeGaps: true,
        minimizeDays: true,
        mode: 'zero_conflicts',
        balanceDifficulty: false,
        sortByDifficulty: true,
      },
    });

    // Both REQ+OPT_B (avg 2.0★) and REQ+OPT_A (avg 4.0★) fit 2 courses; OPT_B must come first!
    const twoCourseSolutions = res.solutions.filter((s) => s.assignments.length === 2);
    expect(twoCourseSolutions).toHaveLength(2);
    expect(twoCourseSolutions[0].assignments.some((a) => a.courseCode === 'OPT_B')).toBe(true);
    expect(twoCourseSolutions[0].metrics.averageDifficulty).toBe(2);
    expect(twoCourseSolutions[1].assignments.some((a) => a.courseCode === 'OPT_A')).toBe(true);
    expect(twoCourseSolutions[1].metrics.averageDifficulty).toBe(4);
  });
});
