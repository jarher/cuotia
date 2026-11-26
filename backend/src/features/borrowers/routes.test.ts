import type { Hono } from 'hono'
import { QueryTypes } from 'sequelize'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrateDomain } from '../../migrations/index.js'
import { createTestApp, signUp } from '../../testing.js'

const { app, sequelize, close } = createTestApp()

async function signInCookie(app: Hono, username: string): Promise<string> {
  const response = await app.request('/api/auth/sign-in/username', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username, password: 'clave-segura-123' }),
  })

  expect(response.status).toBe(200)
  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

async function request(app: Hono, path: string, body: unknown, cookie: string) {
  return app.request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  })
}

describe('borrowers', () => {
  beforeAll(async () => {
    await migrateDomain(sequelize)
  })

  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('crea un prestatario con su primer préstamo sin interés y lo lista', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      {
        name: 'Carlos Pérez',
        phone: '300 123 4567',
        loan: { principal: '1000.00', loanDate: '2026-11-26' },
      },
      cookie,
    )

    expect(created.status).toBe(201)
    expect(await created.json()).toMatchObject({
      borrower: {
        name: 'Carlos Pérez',
        phone: '300 123 4567',
        activeCapital: '1000.00',
        interestOwed: '0.00',
        activeLoans: 1,
        status: 'up_to_date',
      },
    })

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(list.status).toBe(200)
    expect(await list.json()).toEqual({
      borrowers: [
        {
          id: expect.any(Number),
          name: 'Carlos Pérez',
          phone: '300 123 4567',
          activeCapital: '1000.00',
          interestOwed: '0.00',
          activeLoans: 1,
          status: 'up_to_date',
        },
      ],
    })
  })

  it('agrega un préstamo a un prestatario existente y suma el capital vigente', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      { name: 'María Gómez', loan: { principal: '500.00', loanDate: '2026-11-20' } },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const added = await request(
      app,
      `/api/borrowers/${borrower.id}/loans`,
      { principal: '250.50', loanDate: '2026-11-25' },
      cookie,
    )

    expect(added.status).toBe(201)
    expect(await added.json()).toMatchObject({
      loan: { borrowerId: borrower.id, principal: '250.50', status: 'active' },
    })

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(await list.json()).toMatchObject({
      borrowers: [{ activeCapital: '750.50', activeLoans: 2 }],
    })
  })

  it('crea un prestatario sin préstamo con capital vigente 0.00', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(app, '/api/borrowers', { name: 'Ana López' }, cookie)

    expect(created.status).toBe(201)
    expect(await created.json()).toMatchObject({
      borrower: { activeCapital: '0.00', activeLoans: 0 },
    })
  })

  it.each([
    { body: { loan: { principal: '100.00', loanDate: '2026-11-26' } }, campo: 'nombre' },
    { body: { name: 'Ana', loan: { principal: '', loanDate: '2026-11-26' } }, campo: 'capital vacío' },
    { body: { name: 'Ana', loan: { principal: '0', loanDate: '2026-11-26' } }, campo: 'capital cero' },
    { body: { name: 'Ana', loan: { principal: '-10.00', loanDate: '2026-11-26' } }, campo: 'capital negativo' },
    { body: { name: 'Ana', loan: { principal: '10.123', loanDate: '2026-11-26' } }, campo: 'capital con 3 decimales' },
    { body: { name: 'Ana', loan: { principal: '10.00', loanDate: '2026-02-31' } }, campo: 'fecha inválida' },
  ])('rechaza $campo', async ({ body }) => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await request(app, '/api/borrowers', body, cookie)

    expect(response.status).toBe(400)
  })

  it('no permite ver ni agregar préstamos a prestatarios de otro usuario', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    await sequelize.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username)
       VALUES ($id, 'Otro', 'otro@cuotia.local', false, now(), now(), 'otro_usuario')`,
      { bind: { id: 'otro-usuario' } },
    )
    const [result] = await sequelize.query<{ id: string }>(
      `INSERT INTO borrowers (user_id, name) VALUES ($userId, 'Prestatario ajeno') RETURNING id`,
      { type: QueryTypes.SELECT, bind: { userId: 'otro-usuario' } },
    )

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(await list.json()).toEqual({ borrowers: [] })

    const added = await request(
      app,
      `/api/borrowers/${result?.id}/loans`,
      { principal: '100.00', loanDate: '2026-11-26' },
      cookie,
    )
    expect(added.status).toBe(404)
  })

  it('exige sesión para listar', async () => {
    const response = await app.request('/api/borrowers')
    expect(response.status).toBe(401)
  })
})
