import { describe, expect, it } from 'vitest';
import { formatDuration, formatZurichDate, formatZurichTime, formatZurichTimeWithZone, zurichUtcOffset, zurichZoneAbbreviation } from './dateTime';

// The machine running these tests is not in Zurich (e.g. Israel or UTC on CI), so every
// expectation below also proves that the viewer's time zone is not used.

describe('Zurich formatting', () => {
  it('formats a winter instant as CET (UTC+1)', () => {
    const iso = '2026-12-04T07:02:14+00:00';
    expect(formatZurichDate(iso)).toBe('Fri, 4 Dec 2026');
    expect(formatZurichTime(iso)).toBe('08:02');
    expect(formatZurichTime(iso, true)).toBe('08:02:14');
    expect(zurichZoneAbbreviation(iso)).toBe('CET');
    expect(zurichUtcOffset(iso)).toBe('UTC+1');
    expect(formatZurichTimeWithZone(iso)).toBe('08:02:14 CET');
  });

  it('formats a summer instant as CEST (UTC+2)', () => {
    const iso = '2026-07-15T06:30:00+00:00';
    expect(formatZurichDate(iso)).toBe('Wed, 15 Jul 2026');
    expect(formatZurichTime(iso, true)).toBe('08:30:00');
    expect(zurichZoneAbbreviation(iso)).toBe('CEST');
    expect(zurichUtcOffset(iso)).toBe('UTC+2');
  });

  it('uses the Zurich calendar date, not the UTC date', () => {
    // 23:30 UTC on 4 Dec is already 00:30 on 5 Dec in Zurich.
    const iso = '2026-12-04T23:30:00+00:00';
    expect(formatZurichDate(iso)).toBe('Sat, 5 Dec 2026');
    expect(formatZurichTime(iso)).toBe('00:30');
  });

  it('uses 24-hour time at midnight', () => {
    expect(formatZurichTime('2026-12-04T23:00:00+00:00')).toBe('00:00');
  });
});

describe('formatDuration', () => {
  it('formats hours and zero-padded minutes', () => {
    expect(formatDuration('2026-12-04T07:02:14+00:00', '2026-12-04T16:08:40+00:00')).toBe('9 h 06 min');
  });

  it('counts real elapsed time across the autumn daylight-saving change', () => {
    // 00:00 CEST → 07:00 CET on 25 Oct 2026: the wall clock shows 7 hours, 8 really passed.
    expect(formatDuration('2026-10-24T22:00:00+00:00', '2026-10-25T06:00:00+00:00')).toBe('8 h 00 min');
  });

  it('never shows a negative duration', () => {
    expect(formatDuration('2026-12-04T10:00:00+00:00', '2026-12-04T09:00:00+00:00')).toBe('0 h 00 min');
  });
});
