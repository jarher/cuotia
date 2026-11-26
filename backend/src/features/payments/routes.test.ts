import type { Hono } from 'hono'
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

async function request(app: Hono, path: string, body: unknown, cookie?: string) {
  return app.request(path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  })
}

async function createLoan(principal: string, cookie: string): Promise<{ borrowerId: number; loanId: number }> {
  const created = await request(
    app,
    '/api/borrowers',
    { name: 'Carlos Pérez', loan: { principal, loanDate: '2026-11-20' } },
    cookie,
  )
  expect(created.status).toBe(201)

  const { borrower } = (await created.json()) as { borrower: { id: number } }
  const profile = await app.request(`/api/borrowers/${borrower.id}`, { headers: { cookie } })
  const body = await profile.json()

  return { borrowerId: borrower.id, loanId: body.borrower.loans[0].id as number }
}

function pay(loanId: number, amount: string, paidOn: string, cookie: string) {
  return request(
    app,
    `/api/loans/${loanId}/payments`,
    { type: 'capital', amount, paidOn },
    cookie,
  )
}

async function profileOf(borrowerId: number, cookie: string) {
  const response = await app.request(`/api/borrowers/${borrowerId}`, { headers: { cookie } })
  return (await response.json()).borrower
}

describe('pagos de capital', () => {
  beforeAll(async () => {
    await migrateDomain(sequelize)
  })

  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('registra un abono parcial y actualiza el saldo, el historial y el capital vigente', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { borrowerId, loanId } = await createLoan('1000.00', cookie)

    const response = await pay(loanId, '400.00', '2026-11-26', cookie)

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({
      payment: { type: 'capital', amount: '400.00', paidOn: '2026-11-26' },
      loan: { id: loanId, balance: '600.00', status: 'active', paidAt: null },
    })

    const profile = await profileOf(borrowerId, cookie)
    expect(profile).toMatchObject({ activeCapital: '600.00', activeLoans: 1 })
    expect(profile.loans[0]).toMatchObject({
      balance: '600.00',
      status: 'active',
      payments: [{ amount: '400.00', paidOn: '2026-11-26', type: 'capital' }],
    })

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(await list.json()).toMatchObject({ borrowers: [{ activeCapital: '600.00' }] })
  })

  it('acumula varios abonos parciales', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { borrowerId, loanId } = await createLoan('1000.00', cookie)

    expect((await pay(loanId, '200.00', '2026-11-21', cookie)).status).toBe(201)
    expect((await pay(loanId, '300.00', '2026-11-25', cookie)).status).toBe(201)

    const profile = await profileOf(borrowerId, cookie)
    expect(profile).toMatchObject({ activeCapital: '500.00', activeLoans: 1 })
    expect(profile.loans[0].payments).toHaveLength(2)
    expect(profile.loans[0].payments[0]).toMatchObject({ amount: '300.00', paidOn: '2026-11-25' })
  })

  it('cierra el préstamo con un abono total y lo conserva en el historial', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { borrowerId, loanId } = await createLoan('500.00', cookie)

    const response = await pay(loanId, '500.00', '2026-11-26', cookie)

    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({
      loan: { balance: '0.00', status: 'paid', paidAt: '2026-11-26' },
    })

    const profile = await profileOf(borrowerId, cookie)
    expect(profile).toMatchObject({ activeCapital: '0.00', activeLoans: 0 })
    expect(profile.loans).toHaveLength(1)
    expect(profile.loans[0]).toMatchObject({
      status: 'paid',
      paidAt: '2026-11-26',
      balance: '0.00',
      payments: [{ amount: '500.00' }],
    })

    const list = await app.request('/api/borrowers', { headers: { cookie } })
    expect(await list.json()).toMatchObject({
      borrowers: [{ activeCapital: '0.00', activeLoans: 0 }],
    })
  })

  it('rechaza un abono mayor al saldo sin registrar el pago', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { borrowerId, loanId } = await createLoan('500.00', cookie)

    const response = await pay(loanId, '500.01', '2026-11-26', cookie)

    expect(response.status).toBe(400)
    expect((await profileOf(borrowerId, cookie)).loans[0].payments).toEqual([])
  })

  it.each([
    ['0.00', '2026-11-26'],
    ['-1.00', '2026-11-26'],
    ['100.001', '2026-11-26'],
    ['100.00', '26-11-2026'],
    ['100.00', '2026-02-30'],
  ])('rechaza el pago inválido %s / %s', async (amount, paidOn) => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { loanId } = await createLoan('500.00', cookie)

    const response = await pay(loanId, amount, paidOn, cookie)

    expect(response.status).toBe(400)
  })

  it.each(['abc', '0', '-1'])('rechaza el id de préstamo inválido %s', async (id) => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await request(
      app,
      `/api/loans/${id}/payments`,
      { type: 'capital', amount: '100.00', paidOn: '2026-11-26' },
      cookie,
    )

    expect(response.status).toBe(400)
  })

  it('devuelve 404 para un préstamo inexistente', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')

    const response = await pay(999999, '100.00', '2026-11-26', cookie)

    expect(response.status).toBe(404)
  })

  it('no permite abonar a un préstamo de otro usuario', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { borrowerId, loanId } = await createLoan('500.00', cookie)

    await sequelize.query(
      `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username)
       VALUES ($id, 'Otro', 'otro@cuotia.local', false, now(), now(), 'otro_usuario')`,
      { bind: { id: 'otro-usuario' } },
    )
    await sequelize.query('UPDATE borrowers SET user_id = $userId WHERE id = $borrowerId', {
      bind: { userId: 'otro-usuario', borrowerId },
    })

    const response = await pay(loanId, '100.00', '2026-11-26', cookie)

    expect(response.status).toBe(404)
  })

  it('rechaza abonos sobre un préstamo ya pagado', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { loanId } = await createLoan('500.00', cookie)

    expect((await pay(loanId, '500.00', '2026-11-26', cookie)).status).toBe(201)
    const response = await pay(loanId, '100.00', '2026-11-27', cookie)

    expect(response.status).toBe(400)
  })

  it('rechaza un tipo de pago que no sea capital en esta historia', async () => {
    expect((await signUp(app, 'prestamista')).status).toBe(200)
    const cookie = await signInCookie(app, 'prestamista')
    const { loanId } = await createLoan('500.00', cookie)

    const response = await request(
      app,
      `/api/loans/${loanId}/payments`,
      { type: 'interest', amount: '100.00', paidOn: '2026-11-26' },
      cookie,
    )

    expect(response.status).toBe(400)
  })

  it('exige sesión para registrar pagos', async () => {
    const response = await request(app, '/api/loans/1/payments', {
      type: 'capital',
      amount: '100.00',
      paidOn: '2026-11-26',
    })

    expect(response.status).toBe(401)
  })
})
