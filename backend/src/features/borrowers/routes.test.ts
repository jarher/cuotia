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

async function send(
  app: Hono,
  method: 'PATCH' | 'DELETE',
  path: string,
  body: unknown,
  cookie: string,
) {
  return app.request(path, {
    method,
    headers: { 'content-type': 'application/json', cookie },
    body: method === 'DELETE' ? undefined : JSON.stringify(body),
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
          interestPaid: '0.00',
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

  it('muestra el perfil con los préstamos ordenados del más reciente al más antiguo', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      {
        name: 'Carlos Pérez',
        phone: '300 123 4567',
        loan: { principal: '500.00', loanDate: '2026-11-20' },
      },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    await request(
      app,
      `/api/borrowers/${borrower.id}/loans`,
      { principal: '250.50', loanDate: '2026-11-25' },
      cookie,
    )

    const profile = await app.request(`/api/borrowers/${borrower.id}`, {
      headers: { cookie },
    })

    expect(profile.status).toBe(200)
    const body = await profile.json()
    expect(body.borrower).toMatchObject({
      id: borrower.id,
      name: 'Carlos Pérez',
      phone: '300 123 4567',
      activeCapital: '750.50',
      interestOwed: '0.00',
      activeLoans: 2,
      status: 'up_to_date',
    })
    expect(body.borrower.loans).toHaveLength(2)
    expect(body.borrower.loans[0]).toMatchObject({
      principal: '250.50',
      balance: '250.50',
      loanDate: '2026-11-25',
      scheme: 'none',
      status: 'active',
    })
    expect(body.borrower.loans[1]).toMatchObject({
      principal: '500.00',
      balance: '500.00',
      loanDate: '2026-11-20',
      scheme: 'none',
      status: 'active',
    })
  })

  it('incluye los préstamos pagados en el perfil sin sumarlos al capital vigente', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      { name: 'María Gómez', loan: { principal: '500.00', loanDate: '2026-11-20' } },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    await sequelize.query(
      `INSERT INTO loans (borrower_id, scheme, principal, loan_date, status)
       VALUES ($borrowerId, 'none', '300.00', '2026-11-01', 'paid')`,
      { bind: { borrowerId: borrower.id } },
    )

    const profile = await app.request(`/api/borrowers/${borrower.id}`, {
      headers: { cookie },
    })
    const body = await profile.json()

    expect(body.borrower).toMatchObject({ activeCapital: '500.00', activeLoans: 1 })
    expect(body.borrower.loans).toHaveLength(2)
    const paidLoan = body.borrower.loans.find((loan: { status: string }) => loan.status === 'paid')
    expect(paidLoan).toMatchObject({ principal: '300.00', balance: '300.00', status: 'paid' })
  })

  it('muestra el perfil sin préstamos con capital vigente 0.00', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(app, '/api/borrowers', { name: 'Ana López' }, cookie)
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const profile = await app.request(`/api/borrowers/${borrower.id}`, {
      headers: { cookie },
    })

    expect(profile.status).toBe(200)
    expect(await profile.json()).toMatchObject({
      borrower: { activeCapital: '0.00', activeLoans: 0, loans: [] },
    })
  })

  it.each(['abc', '0', '-1'])('rechaza id inválido %s en el perfil', async (id) => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await app.request(`/api/borrowers/${id}`, { headers: { cookie } })

    expect(response.status).toBe(400)
  })

  it('devuelve 404 si el prestatario del perfil no existe', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await app.request('/api/borrowers/999999', { headers: { cookie } })

    expect(response.status).toBe(404)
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

    const profile = await app.request(`/api/borrowers/${result?.id}`, { headers: { cookie } })
    expect(profile.status).toBe(404)

    const added = await request(
      app,
      `/api/borrowers/${result?.id}/loans`,
      { principal: '100.00', loanDate: '2026-11-26' },
      cookie,
    )
    expect(added.status).toBe(404)
  })

  it('edita el nombre y el teléfono de un prestatario y refresca perfil y listado', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      {
        name: 'Carlos Pérez',
        phone: '300 123 4567',
        loan: { principal: '500.00', loanDate: '2026-11-20' },
      },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const updated = await send(
      app,
      'PATCH',
      `/api/borrowers/${borrower.id}`,
      { name: 'Carlos Pérez García', phone: '311 987 6543' },
      cookie,
    )

    expect(updated.status).toBe(200)
    expect((await updated.json()).borrower).toMatchObject({
      name: 'Carlos Pérez García',
      phone: '311 987 6543',
      activeCapital: '500.00',
    })

    const profile = await app.request(`/api/borrowers/${borrower.id}`, { headers: { cookie } })
    expect((await profile.json()).borrower).toMatchObject({
      name: 'Carlos Pérez García',
      phone: '311 987 6543',
    })

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(await list.json()).toMatchObject({
      borrowers: [{ name: 'Carlos Pérez García', phone: '311 987 6543' }],
    })
  })

  it('permite dejar el teléfono vacío al editar un prestatario', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(
      app,
      '/api/borrowers',
      { name: 'Ana López', phone: '300 123 4567' },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const updated = await send(
      app,
      'PATCH',
      `/api/borrowers/${borrower.id}`,
      { name: 'Ana López', phone: null },
      cookie,
    )

    expect(updated.status).toBe(200)
    expect((await updated.json()).borrower.phone).toBeNull()
  })

  it('rechaza editar un prestatario con datos inválidos o ajeno', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const created = await request(app, '/api/borrowers', { name: 'Ana López' }, cookie)
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const invalid = await send(
      app,
      'PATCH',
      `/api/borrowers/${borrower.id}`,
      { name: '   ', phone: '123' },
      cookie,
    )
    expect(invalid.status).toBe(400)

    await sequelize.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username)
       VALUES ($id, 'Otro', 'otro@cuotia.local', false, now(), now(), 'otro_usuario')`,
      { bind: { id: 'otro-usuario' } },
    )
    const [foreign] = await sequelize.query<{ id: number }>(
      `INSERT INTO borrowers (user_id, name) VALUES ($userId, 'Ajeno') RETURNING id`,
      { type: QueryTypes.SELECT, bind: { userId: 'otro-usuario' } },
    )

    const foreignUpdate = await send(
      app,
      'PATCH',
      `/api/borrowers/${foreign?.id}`,
      { name: 'Modificado' },
      cookie,
    )
    expect(foreignUpdate.status).toBe(404)
  })

  it('exige sesión para listar y ver el perfil', async () => {
    const list = await app.request('/api/borrowers')
    expect(list.status).toBe(401)

    const profile = await app.request('/api/borrowers/1')
    expect(profile.status).toBe(401)
  })
})
