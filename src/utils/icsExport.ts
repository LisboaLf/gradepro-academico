import type { ClassOffer, Course, DayOfWeek, PlannedSemester } from '../types';

const ICS_DAY_MAP: Record<DayOfWeek, { byday: string; offsetDays: number }> = {
  SEG: { byday: 'MO', offsetDays: 0 },
  TER: { byday: 'TU', offsetDays: 1 },
  QUA: { byday: 'WE', offsetDays: 2 },
  QUI: { byday: 'TH', offsetDays: 3 },
  SEX: { byday: 'FR', offsetDays: 4 },
  SAB: { byday: 'SA', offsetDays: 5 },
};

function formatIcsDateTime(date: Date, minutesFromMidnight: number): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const hh = String(Math.floor(minutesFromMidnight / 60)).padStart(2, '0');
  const mm = String(minutesFromMidnight % 60).padStart(2, '0');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function getNextMonday(): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 1=Mon
  const diff = (1 - day + 7) % 7 || 7;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}

export function generateSemesterICS(
  semester: PlannedSemester,
  courses: Course[],
  classOffers: ClassOffer[]
): string {
  const courseMap = new Map(courses.map((c) => [c.code, c]));
  const offerMap = new Map(classOffers.map((o) => [o.id, o]));
  const baseMonday = getNextMonday();
  const nowStamp = formatIcsDateTime(new Date(), new Date().getHours() * 60 + new Date().getMinutes());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//GradePro//Simulador Academico//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Grade ${semester.label}`)}`,
  ];

  for (const sel of semester.selectedCourses) {
    if (!sel.classOfferId) continue;
    const offer = offerMap.get(sel.classOfferId);
    if (!offer) continue;
    const course = courseMap.get(sel.courseCode);
    const title = course ? `${course.code} — ${course.name}` : sel.courseCode;

    for (const slot of offer.slots) {
      const dayMeta = ICS_DAY_MAP[slot.day];
      const eventDate = new Date(baseMonday);
      eventDate.setDate(baseMonday.getDate() + dayMeta.offsetDays);

      const dtStart = formatIcsDateTime(eventDate, slot.startMinutes);
      const dtEnd = formatIcsDateTime(eventDate, slot.endMinutes);

      const descriptionParts = [
        `Turma: ${offer.name}`,
        slot.type ? `Tipo: ${slot.type}` : '',
        offer.professor ? `Professor(a): ${offer.professor}` : '',
        offer.notes ? `Obs: ${offer.notes}` : '',
        `Semestre: ${semester.label}`,
      ].filter(Boolean);

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${sel.courseCode}-${offer.id}-${slot.id}@gradepro.local`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART:${dtStart}`);
      lines.push(`DTEND:${dtEnd}`);
      lines.push(`RRULE:FREQ=WEEKLY;COUNT=16;BYDAY=${dayMeta.byday}`);
      lines.push(`SUMMARY:${escapeIcsText(`${title} (${offer.name})`)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`);
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
