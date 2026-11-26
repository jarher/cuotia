import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

describe('POST /api/auth/sign-in/username', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('inicia sesión con usuario y contraseña y entrega cookie de sesión', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)

    const response = await app.request('/api/auth/sign-in/username', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        username: 'prestamista',
        password: 'clave-segura-123',
      }),
    })

    expect(response.status).toBe(200)
    expect((await response.json()).user).toMatchObject({ username: 'prestamista' })

    const cookie = response.headers.get('set-cookie') ?? ''
    expect(cookie).toContain('better-auth.session_token=')
    expect(cookie).toMatch(/HttpOnly/i)
    expect(cookie).toMatch(/SameSite=Lax/i)
  })
})
