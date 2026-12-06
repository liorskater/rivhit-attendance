// Display formatting for server timestamps. Every value is formatted with an explicit
// time zone, so the viewer's own computer time zone never changes what is shown.
// These functions only format instants the server returned; nothing here reads the
// browser clock.

const ZURICH = 'Europe/Zurich';

function zurichParts(isoTimestamp: string, options: Intl.DateTimeFormatOptions): Partial<Record<Intl.DateTimeFormatPartTypes, string>> {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: ZURICH, ...options }).formatToParts(new Date(isoTimestamp));
  return Object.fromEntries(parts.map((part) => [part.type, part.value]));
}

/** "Fri, 4 Dec 2026" – the Zurich calendar date of the instant. */
export function formatZurichDate(isoTimestamp: string): string {
  const p = zurichParts(isoTimestamp, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
}

/** "08:02" or, with seconds, "08:02:14" – 24-hour Zurich wall-clock time. */
export function formatZurichTime(isoTimestamp: string, withSeconds = false): string {
  const p = zurichParts(isoTimestamp, { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  return withSeconds ? `${p.hour}:${p.minute}:${p.second}` : `${p.hour}:${p.minute}`;
}

/** "UTC+1" in winter, "UTC+2" in summer (the Zurich offset at that instant). */
export function zurichUtcOffset(isoTimestamp: string): string {
  const offset = zurichParts(isoTimestamp, { timeZoneName: 'shortOffset' }).timeZoneName ?? '';
  return offset.replace('GMT', 'UTC');
}

/** "CET" in winter, "CEST" in summer. Falls back to the offset if a browser returns one. */
export function zurichZoneAbbreviation(isoTimestamp: string): string {
  const name = zurichParts(isoTimestamp, { timeZoneName: 'short' }).timeZoneName ?? '';
  if (name === 'CET' || name === 'CEST') {
    return name;
  }
  return zurichUtcOffset(isoTimestamp) === 'UTC+2' ? 'CEST' : 'CET';
}

/** "08:02:14 CET" – used in banners. */
export function formatZurichTimeWithZone(isoTimestamp: string): string {
  return `${formatZurichTime(isoTimestamp, true)} ${zurichZoneAbbreviation(isoTimestamp)}`;
}

/**
 * "9 h 06 min" – from two server instants. Uses absolute instants, so a shift
 * across a daylight-saving change still has the correct length.
 */
export function formatDuration(clockInAt: string, clockOutAt: string): string {
  const totalMinutes = Math.max(0, Math.floor((Date.parse(clockOutAt) - Date.parse(clockInAt)) / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = String(totalMinutes % 60).padStart(2, '0');
  return `${hours} h ${minutes} min`;
}
