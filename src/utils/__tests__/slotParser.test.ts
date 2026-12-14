import { describe, expect, it } from 'vitest';
import { parseQuickSlots } from '../slotParser';

describe('slotParser', () => {
  it('parses multi-block schedule with same-day non-contiguous intervals', () => {
    const res = parseQuickSlots('TER 10-12, QUI 10-12, QUI 13-15');
    expect(res.errors).toHaveLength(0);
    expect(res.hasInternalOverlap).toBe(false);
    expect(res.slots).toHaveLength(3);
    expect(res.slots[0]).toMatchObject({ day: 'TER', startMinutes: 600, endMinutes: 720 });
    expect(res.slots[1]).toMatchObject({ day: 'QUI', startMinutes: 600, endMinutes: 720 });
    expect(res.slots[2]).toMatchObject({ day: 'QUI', startMinutes: 780, endMinutes: 900 });
  });

  it('parses semicolons, HH:MM format, and slot type labels', () => {
    const res = parseQuickSlots('SEG 08:00-10:00 (Teórica); QUA 08:00-10:00 (Lab)');
    expect(res.errors).toHaveLength(0);
    expect(res.slots).toHaveLength(2);
    expect(res.slots[0]).toMatchObject({
      day: 'SEG',
      startMinutes: 480,
      endMinutes: 600,
      type: 'Teórica',
    });
    expect(res.slots[1]).toMatchObject({
      day: 'QUA',
      startMinutes: 480,
      endMinutes: 600,
      type: 'Lab',
    });
  });

  it('supports + shorthand for same-day blocks and flags internal overlap', () => {
    const ok = parseQuickSlots('QUI 10-12 + 13-15');
    expect(ok.errors).toHaveLength(0);
    expect(ok.hasInternalOverlap).toBe(false);
    expect(ok.slots).toHaveLength(2);

    const overlap = parseQuickSlots('TER 10-12, TER 11-13');
    expect(overlap.hasInternalOverlap).toBe(true);
  });
});
