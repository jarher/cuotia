import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

function sessionCookie(response: Response): string {
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

describe('GET /api/loans/:id', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('devuelve 401 sin sesión', async () => {
    const response = await app.request('/api/loans/1')

    expect(response.status).toBe(401)
  })

  it('permite el paso con una sesión activa', async () => {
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

    const response = await app.request('/api/loans/1', {
      headers: { cookie: sessionCookie(signIn) },
    })

    expect(response.status).toBe(200)
  })
})
