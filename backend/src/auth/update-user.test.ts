import type { Hono } from 'hono'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

const PASSWORD = 'clave-segura-123'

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

function updateUser(app: Hono, body: unknown, cookie?: string) {
  return app.request('/api/auth/update-user', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  })
}

describe('POST /api/auth/update-user', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('cambia el nombre de usuario y permite ingresar con el nuevo', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await updateUser(
      app,
      { username: 'nuevo_usuario', name: 'nuevo_usuario' },
      cookie,
    )

    expect(response.status).toBe(200)

    const updatedCookie = cookieOf(response) || cookie
    const session = await app.request('/api/auth/get-session', {
      headers: { cookie: updatedCookie },
    })

    expect(session.status).toBe(200)
    expect(await session.json()).toMatchObject({
      user: {
        username: 'nuevo_usuario',
        name: 'nuevo_usuario',
      },
    })

    expect((await signIn(app, 'prestamista')).status).toBe(401)
    expect((await signIn(app, 'nuevo_usuario')).status).toBe(200)
  })

  it('rechaza un usuario inválido', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await updateUser(app, { username: 'ab' }, cookie)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'USERNAME_TOO_SHORT',
      message: 'Username is too short',
    })
  })

  it('rechaza un usuario con caracteres no permitidos', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await updateUser(app, { username: 'usuario con espacio' }, cookie)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({
      code: 'INVALID_USERNAME',
      message: 'Username is invalid',
    })
  })

  it('rechaza la petición sin sesión', async () => {
    const response = await updateUser(app, { username: 'nuevo_usuario' })

    expect(response.status).toBe(401)
  })
})
