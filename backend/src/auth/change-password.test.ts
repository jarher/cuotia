import type { Hono } from 'hono'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

const PASSWORD = 'clave-segura-123'
const NEW_PASSWORD = 'nueva-clave-456'

function cookieOf(response: Response): string {
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

function signIn(app: Hono, username: string, password = PASSWORD) {
  return app.request('/api/auth/sign-in/username', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

async function signInCookie(app: Hono, username: string): Promise<string> {
  const response = await signIn(app, username)
  expect(response.status).toBe(200)
  return cookieOf(response)
}

function changePassword(app: Hono, body: unknown, cookie?: string) {
  return app.request('/api/auth/change-password', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  })
}

function sessionStatus(app: Hono, cookie: string) {
  return app.request('/api/loans/1', { headers: { cookie } })
}

describe('POST /api/auth/change-password', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('rechaza una contraseña actual incorrecta', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await changePassword(
      app,
      {
        currentPassword: 'incorrecta',
        newPassword: NEW_PASSWORD,
        revokeOtherSessions: true,
      },
      cookie,
    )

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'INVALID_PASSWORD',
      message: 'Invalid password',
    })

    expect((await signIn(app, 'prestamista', PASSWORD)).status).toBe(200)
  })

  it('rechaza una contraseña nueva demasiado corta', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await changePassword(
      app,
      {
        currentPassword: PASSWORD,
        newPassword: 'corto1',
        revokeOtherSessions: true,
      },
      cookie,
    )

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'PASSWORD_TOO_SHORT',
      message: 'Password too short',
    })
  })

  it('cambia la contraseña, cierra la sesión anterior y abre una nueva', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const previousCookie = await signInCookie(app, 'prestamista')

    const response = await changePassword(
      app,
      {
        currentPassword: PASSWORD,
        newPassword: NEW_PASSWORD,
        revokeOtherSessions: true,
      },
      previousCookie,
    )

    expect(response.status).toBe(200)

    const newCookie = cookieOf(response)
    expect(newCookie).toContain('better-auth.session_token=')

    expect((await sessionStatus(app, previousCookie)).status).toBe(401)
    expect((await sessionStatus(app, newCookie)).status).toBe(200)

    expect((await signIn(app, 'prestamista', PASSWORD)).status).toBe(401)
    expect((await signIn(app, 'prestamista', NEW_PASSWORD)).status).toBe(200)
  })

  it('rechaza la petición sin sesión', async () => {
    const response = await changePassword(app, {
      currentPassword: PASSWORD,
      newPassword: NEW_PASSWORD,
      revokeOtherSessions: true,
    })

    expect(response.status).toBe(401)
  })
})
