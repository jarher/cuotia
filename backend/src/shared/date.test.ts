import { afterEach, describe, expect, it } from 'vitest'
import { DEFAULT_TIME_ZONE, resolveTimeZone, todayDateOnly } from './date.js'

const originalTimeZone = process.env.APP_TIMEZONE

afterEach(() => {
  if (originalTimeZone === undefined) {
    delete process.env.APP_TIMEZONE
  } else {
    process.env.APP_TIMEZONE = originalTimeZone
  }
})

describe('fecha por zona horaria', () => {
  it('calcula la fecha local en la zona del usuario', () => {
    const now = new Date('2026-11-26T02:00:00.000Z')

    expect(todayDateOnly('Pacific/Kiritimati', now)).toBe('2026-11-26')
    expect(todayDateOnly('America/Bogota', now)).toBe('2026-11-25')
    expect(todayDateOnly('Pacific/Honolulu', now)).toBe('2026-11-25')
  })

  it('usa el encabezado cuando es una zona válida', () => {
    expect(resolveTimeZone('Pacific/Honolulu')).toBe('Pacific/Honolulu')
  })

  it('descarta encabezados inválidos', () => {
    delete process.env.APP_TIMEZONE
    expect(resolveTimeZone('No/Una_Zona')).toBe(DEFAULT_TIME_ZONE)
    expect(resolveTimeZone('')).toBe(DEFAULT_TIME_ZONE)
    expect(resolveTimeZone(undefined)).toBe(DEFAULT_TIME_ZONE)
  })

  it('usa APP_TIMEZONE como configuración por defecto', () => {
    process.env.APP_TIMEZONE = 'America/Mexico_City'
    expect(resolveTimeZone('Zona/Invalida')).toBe('America/Mexico_City')
  })
})
