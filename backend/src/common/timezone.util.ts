interface ZonedDateTimeParts {
  year: number
  month: number
  day: number
  hour: number
  minute: number
  second: number
}

function getZonedParts(date: Date, timeZone: string): ZonedDateTimeParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(
    parts.map(({ type, value }) => [type, Number(value)]),
  )
  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
  }
}

function asLocalEpoch(parts: ZonedDateTimeParts): number {
  return Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  )
}

function matchesLocalDateTime(
  date: Date,
  expected: ZonedDateTimeParts,
  timeZone: string,
): boolean {
  const actual = getZonedParts(date, timeZone)
  return (
    actual.year === expected.year &&
    actual.month === expected.month &&
    actual.day === expected.day &&
    actual.hour === expected.hour &&
    actual.minute === expected.minute &&
    actual.second === expected.second
  )
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en', { timeZone })
    return true
  } catch {
    return false
  }
}

export function localDateTimeToUtc(
  dateKey: string,
  time: string,
  timeZone: string,
): Date {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey)
  const timeMatch = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time)
  if (!dateMatch || !timeMatch || !isValidTimeZone(timeZone)) {
    throw new RangeError('A valid local date, time, and IANA timezone are required')
  }

  const expected: ZonedDateTimeParts = {
    year: Number(dateMatch[1]),
    month: Number(dateMatch[2]),
    day: Number(dateMatch[3]),
    hour: Number(timeMatch[1]),
    minute: Number(timeMatch[2]),
    second: 0,
  }
  const dateCheck = new Date(
    Date.UTC(expected.year, expected.month - 1, expected.day),
  )
  if (
    dateCheck.getUTCFullYear() !== expected.year ||
    dateCheck.getUTCMonth() + 1 !== expected.month ||
    dateCheck.getUTCDate() !== expected.day
  ) {
    throw new RangeError('Invalid local date')
  }

  const localEpoch = asLocalEpoch(expected)
  const offsets = new Set<number>()
  for (let hours = -48; hours <= 48; hours += 6) {
    const sample = new Date(localEpoch + hours * 3_600_000)
    offsets.add(asLocalEpoch(getZonedParts(sample, timeZone)) - sample.getTime())
  }

  const candidates = [...offsets].map(
    (offset) => new Date(localEpoch - offset),
  )
  const matchingInstants = candidates
    .filter((candidate) => matchesLocalDateTime(candidate, expected, timeZone))
    .sort((left, right) => left.getTime() - right.getTime())
  if (matchingInstants.length) return matchingInstants[0]

  // For a nonexistent wall time during a spring-forward gap, move forward
  // by the gap, matching the usual compatible timezone disambiguation.
  const afterGapCandidates = candidates
    .map((candidate) => ({
      candidate,
      localDifference:
        asLocalEpoch(getZonedParts(candidate, timeZone)) - localEpoch,
    }))
    .filter(({ localDifference }) => localDifference > 0)
    .sort(
      (left, right) =>
        left.localDifference - right.localDifference ||
        left.candidate.getTime() - right.candidate.getTime(),
    )
  if (afterGapCandidates.length) return afterGapCandidates[0].candidate

  throw new RangeError('Unable to resolve local time in the requested timezone')
}

export function getLocalDateKey(date: Date, timeZone: string): string {
  const { year, month, day } = getZonedParts(date, timeZone)
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function getLocalTimeKey(date: Date, timeZone: string): string {
  const { hour, minute } = getZonedParts(date, timeZone)
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

export function getLocalWeekday(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split('-').map(Number)
  const result = new Date(Date.UTC(year, month - 1, day + days))
  return `${result.getUTCFullYear()}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`
}
