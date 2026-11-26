export const DEFAULT_TIME_ZONE = 'America/Bogota'

export function isValidTimeZone(timeZone: string | null | undefined): timeZone is string {
  if (!timeZone || timeZone.trim() === '') {
    return false
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

export function resolveTimeZone(header: string | string[] | undefined): string {
  const requested = Array.isArray(header) ? header[0] : header

  if (isValidTimeZone(requested)) {
    return requested
  }

  const configured = process.env.APP_TIMEZONE?.trim()

  if (isValidTimeZone(configured)) {
    return configured
  }

  return DEFAULT_TIME_ZONE
}

export function todayDateOnly(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? ''

  return `${part('year')}-${part('month')}-${part('day')}`
}
