export const DEFAULT_TIME_ZONE = 'America/Bogota'

const STORAGE_KEY = 'cuotia:time-zone'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000
const GEOLOCATION_TIMEOUT_MS = 8000
const IP_TIMEOUT_MS = 6000

type CachedTimeZone = {
  timeZone: string
  detectedAt: number
}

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

function systemTimeZone(): string | null {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  return isValidTimeZone(timeZone) ? timeZone : null
}

function readCache(): string | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return null
    }

    const cached = JSON.parse(raw) as CachedTimeZone

    if (
      !isValidTimeZone(cached.timeZone) ||
      typeof cached.detectedAt !== 'number' ||
      Date.now() - cached.detectedAt > CACHE_TTL_MS
    ) {
      window.localStorage.removeItem(STORAGE_KEY)
      return null
    }

    return cached.timeZone
  } catch {
    return null
  }
}

function saveCache(timeZone: string): void {
  try {
    const cached: CachedTimeZone = { timeZone, detectedAt: Date.now() }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cached))
  } catch {
    // Sin almacenamiento disponible se vuelve a detectar en la próxima sesión.
  }
}

async function timeZoneFromGeolocation(): Promise<string | null> {
  if (!navigator.geolocation) {
    return null
  }

  return new Promise((resolve) => {
    let settled = false

    const finish = (timeZone: string | null) => {
      if (!settled) {
        settled = true
        resolve(timeZone)
      }
    }

    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        try {
          const { default: lookup } = await import('tz-lookup')
          const timeZone = lookup(coords.latitude, coords.longitude)
          finish(isValidTimeZone(timeZone) ? timeZone : null)
        } catch {
          finish(null)
        }
      },
      () => finish(null),
      {
        enableHighAccuracy: false,
        timeout: GEOLOCATION_TIMEOUT_MS,
        maximumAge: CACHE_TTL_MS,
      },
    )
  })
}

async function timeZoneFromIp(): Promise<string | null> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), IP_TIMEOUT_MS)

  try {
    const response = await fetch('https://ipwho.is/', {
      signal: controller.signal,
      headers: { accept: 'application/json' },
    })

    if (!response.ok) {
      return null
    }

    const data = (await response.json()) as {
      success?: boolean
      timezone?: { id?: string }
    }
    const timeZone = data.timezone?.id

    return data.success === false || !isValidTimeZone(timeZone) ? null : timeZone
  } catch {
    return null
  } finally {
    window.clearTimeout(timeout)
  }
}

export function getTimeZone(): string {
  return readCache() ?? systemTimeZone() ?? DEFAULT_TIME_ZONE
}

export function shouldPromptForTimeZone(): boolean {
  return readCache() === null
}

export async function detectTimeZone(useGeolocation: boolean): Promise<string> {
  const cached = readCache()

  if (cached) {
    return cached
  }

  const fromLocation = useGeolocation ? await timeZoneFromGeolocation() : null
  const timeZone = fromLocation ?? (await timeZoneFromIp()) ?? systemTimeZone() ?? DEFAULT_TIME_ZONE

  saveCache(timeZone)
  return timeZone
}
