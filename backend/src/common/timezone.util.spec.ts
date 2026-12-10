import {
  addDaysToDateKey,
  getLocalDateKey,
  isValidTimeZone,
  localDateTimeToUtc,
} from './timezone.util.js';

describe('timezone utilities', () => {
  it('validates IANA timezone identifiers', () => {
    expect(isValidTimeZone('Asia/Karachi')).toBe(true);
    expect(isValidTimeZone('Invalid/Timezone')).toBe(false);
  });

  it('converts company-local times to UTC across daylight-saving boundaries', () => {
    expect(
      localDateTimeToUtc('2026-03-08', '02:30', 'America/New_York').toISOString(),
    ).toBe('2026-03-08T07:30:00.000Z');
    expect(
      localDateTimeToUtc('2026-11-01', '01:30', 'America/New_York').toISOString(),
    ).toBe('2026-11-01T05:30:00.000Z');
  });

  it('formats local dates and increments date keys without host timezone influence', () => {
    expect(getLocalDateKey(new Date('2026-01-01T01:00:00.000Z'), 'America/Los_Angeles'))
      .toBe('2025-12-31');
    expect(addDaysToDateKey('2026-12-31', 1)).toBe('2027-01-01');
  });
});
