import { QueryTypes } from 'sequelize'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { requireEnv } from '../env.js'
import { createTestApp, signUp } from '../testing.js'

const { app, sequelize, close } = createTestApp()

describe('POST /api/auth/sign-up/email', () => {
  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('crea el primer usuario, usa el correo configurado y cierra el registro', async () => {
    const response = await signUp(app, 'prestamista')

    expect(response.status).toBe(200)

    const body = await response.json()
    expect(body.user).toMatchObject({
      username: 'prestamista',
      email: requireEnv('AUTH_EMAIL'),
    })

    const setup = await app.request('/api/setup')
    expect(await setup.json()).toEqual({ open: false })
  })

  it('rechaza un segundo registro cuando ya existe un usuario', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)

    const response = await signUp(app, 'segundo_usuario')

    expect(response.status).toBe(403)
    expect(await response.json()).toMatchObject({
      message: expect.stringContaining('registro'),
    })

    const users = await sequelize.query<{ count: string }>(
      'SELECT COUNT(*)::text AS count FROM "user"',
      { type: QueryTypes.SELECT, plain: true },
    )
    expect(users?.count).toBe('1')
  })

  it.each([
    {
      campo: 'username',
      username: 'ab',
      password: 'clave-segura-123',
      code: 'USERNAME_TOO_SHORT',
      message: 'Username is too short',
    },
    {
      campo: 'password',
      username: 'prestamista',
      password: 'corto1',
      code: 'PASSWORD_TOO_SHORT',
      message: 'Password too short',
    },
  ])('rechaza $campo fuera de rango', async ({ username, password, code, message }) => {
    const response = await signUp(app, username, password)

    expect(response.status).toBe(400)
    expect(await response.json()).toMatchObject({ code, message })
  })
})
