import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

function sessionCookie(response: Response): string {
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

describe('POST /api/auth/sign-out', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('cierra la sesión', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)

    const signIn = await app.request('/api/auth/sign-in/username', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: 'prestamista',
        password: 'clave-segura-123',
      }),
    })
    expect(signIn.status).toBe(200)

    const cookie = sessionCookie(signIn)

    const before = await app.request('/api/auth/get-session', { headers: { cookie } })
    expect((await before.json()).user).toMatchObject({ username: 'prestamista' })

    const signOut = await app.request('/api/auth/sign-out', {
      method: 'POST',
      headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({}),
    })

    expect(signOut.status).toBe(200)
    expect(await signOut.json()).toMatchObject({ success: true })

    const after = await app.request('/api/auth/get-session', { headers: { cookie } })
    expect(await after.json()).toBeNull()
  })
})
