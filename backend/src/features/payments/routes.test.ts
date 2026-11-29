import { addDays, addMonths, format, parseISO, subMonths } from 'date-fns'
import type { Hono } from 'hono'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrateDomain } from '../../migrations/index.js'
import { todayDateOnly } from '../../shared/date.js'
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
      'x-time-zone': 'UTC',
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(body),
  })
}

async function send(
  app: Hono,
  method: 'PATCH' | 'DELETE',
  path: string,
  body: unknown,
  cookie?: string,
) {
  return app.request(path, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-time-zone': 'UTC',
      ...(cookie ? { cookie } : {}),
    },
    body: method === 'DELETE' ? undefined : JSON.stringify(body),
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
  const profile = await app.request(`/api/borrowers/${borrower.id}`, {
    headers: { cookie, 'x-time-zone': 'UTC' },
  })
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
  const response = await app.request(`/api/borrowers/${borrowerId}`, {
    headers: { cookie, 'x-time-zone': 'UTC' },
  })
  return (await response.json()).borrower
}

function payWithType(
  loanId: number,
  type: string,
  amount: string,
  paidOn: string,
  cookie: string,
) {
  return request(app, `/api/loans/${loanId}/payments`, { type, amount, paidOn }, cookie)
}

function dateMonthsAgo(months: number): string {
  return format(subMonths(parseISO(todayDateOnly('UTC')), months), 'yyyy-MM-dd')
}

function oneMonthAfter(date: string): string {
  return format(addMonths(parseISO(date), 1), 'yyyy-MM-dd')
}

function monthsAfter(date: string, months: number): string {
  return format(addMonths(parseISO(date), months), 'yyyy-MM-dd')
}

function daysAfter(date: string, days: number): string {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd')
}

async function createInterestLoan(cookie: string, loanDate: string) {
  const created = await request(app, '/api/borrowers', {
    name: 'Carlos Pérez',
    loan: { scheme: 'simple', interestRate: '5.00', principal: '1000.00', loanDate },
  }, cookie)
  expect(created.status).toBe(201)

  const { borrower } = (await created.json()) as { borrower: { id: number } }
  const profile = await profileOf(borrower.id, cookie)

  return { borrowerId: borrower.id, loanId: profile.loans[0].id as number }
}

async function signInFreshUser() {
  expect((await signUp(app, 'prestamista')).status).toBe(200)
  return signInCookie(app, 'prestamista')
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

  it('rechaza un tipo de pago desconocido', async () => {
    const cookie = await signInFreshUser()
    const { loanId } = await createLoan('500.00', cookie)

    const response = await payWithType(loanId, 'other', '100.00', '2026-11-26', cookie)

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

  describe('abono de capital en préstamos con interés', () => {
    it('recalcula las cuotas siguientes sobre el nuevo saldo', async () => {
      const cookie = await signInFreshUser()
      const loanDate = dateMonthsAgo(3)
      const paidOn = daysAfter(oneMonthAfter(loanDate), 5)
      const { borrowerId, loanId } = await createInterestLoan(cookie, loanDate)

      const response = await payWithType(loanId, 'capital', '400.00', paidOn, cookie)

      expect(response.status).toBe(201)
      expect((await response.json()).loan).toMatchObject({
        balance: '600.00',
        interestOwed: '130.00',
        status: 'active',
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({ activeCapital: '600.00', interestOwed: '130.00' })
      expect(profile.loans[0].installments.slice(0, 3)).toMatchObject([
        { number: 1, dueDate: oneMonthAfter(loanDate), amount: '50.00' },
        { number: 2, dueDate: monthsAfter(loanDate, 2), amount: '50.00' },
        { number: 3, dueDate: monthsAfter(loanDate, 3), amount: '30.00' },
      ])
      expect(profile.loans[0].nextInstallment).toMatchObject({
        dueDate: monthsAfter(loanDate, 3),
        amount: '30.00',
      })

      const list = await app.request('/api/borrowers', {
        headers: { cookie, 'x-time-zone': 'UTC' },
      })
      expect(await list.json()).toMatchObject({
        borrowers: [{ activeCapital: '600.00', interestOwed: '130.00' }],
      })
    })

    it('cobra el período en curso al saldar el capital y no genera más cuotas', async () => {
      const cookie = await signInFreshUser()
      const loanDate = dateMonthsAgo(1)
      const paidOn = daysAfter(loanDate, 5)
      const { borrowerId, loanId } = await createInterestLoan(cookie, loanDate)

      const capital = await payWithType(loanId, 'capital', '1000.00', paidOn, cookie)

      expect(capital.status).toBe(201)
      expect((await capital.json()).loan).toMatchObject({
        balance: '0.00',
        interestOwed: '50.00',
        status: 'active',
        paidAt: null,
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile.loans[0].installments).toEqual([
        expect.objectContaining({ number: 1, dueDate: paidOn, amount: '50.00' }),
      ])
      expect(profile.loans[0].nextInstallment).toBeNull()

      const interest = await payWithType(loanId, 'interest', '50.00', paidOn, cookie)
      expect(interest.status).toBe(201)
      expect((await interest.json()).loan).toMatchObject({
        balance: '0.00',
        interestOwed: '0.00',
        status: 'paid',
        paidAt: paidOn,
      })
    })
  })

  describe('pagos de interés', () => {
    it('registra un pago de interés sin modificar el capital', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createInterestLoan(cookie, dateMonthsAgo(1))
      const today = todayDateOnly('UTC')

      const response = await payWithType(loanId, 'interest', '20.00', today, cookie)

      expect(response.status).toBe(201)
      expect(await response.json()).toMatchObject({
        payment: { type: 'interest', amount: '20.00', paidOn: today },
        loan: { balance: '1000.00', interestOwed: '30.00', status: 'active' },
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({
        activeCapital: '1000.00',
        interestOwed: '30.00',
        interestPaid: '20.00',
      })
      expect(profile.loans[0]).toMatchObject({
        balance: '1000.00',
        interestOwed: '30.00',
        interestPaid: '20.00',
      })
      expect(profile.loans[0].installments[0]).toMatchObject({
        paid: false,
        paidAmount: '20.00',
      })
    })

    it('aplica un pago que cubre varias cuotas a las más antiguas', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createInterestLoan(cookie, dateMonthsAgo(2))
      const today = todayDateOnly('UTC')

      const response = await payWithType(loanId, 'interest', '75.00', today, cookie)

      expect(response.status).toBe(201)
      expect((await response.json()).loan.interestOwed).toBe('25.00')

      const profile = await profileOf(borrowerId, cookie)
      expect(profile.loans[0].installments.slice(0, 2)).toMatchObject([
        { number: 1, paid: true, paidAmount: '50.00' },
        { number: 2, paid: false, paidAmount: '25.00' },
      ])
      expect(profile.loans[0].interestPaid).toBe('75.00')
    })

    it('rechaza un pago de interés mayor al adeudado sin registrarlo', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createInterestLoan(cookie, dateMonthsAgo(1))

      const response = await payWithType(
        loanId,
        'interest',
        '50.01',
        todayDateOnly('UTC'),
        cookie,
      )

      expect(response.status).toBe(400)
      expect(await response.json()).toMatchObject({
        message: 'El pago no puede superar el interés adeudado',
      })
      expect((await profileOf(borrowerId, cookie)).loans[0].payments).toEqual([])
    })

    it('rechaza un pago de interés cuando no hay interés adeudado', async () => {
      const cookie = await signInFreshUser()
      const { loanId } = await createInterestLoan(cookie, todayDateOnly('UTC'))

      const response = await payWithType(
        loanId,
        'interest',
        '10.00',
        todayDateOnly('UTC'),
        cookie,
      )

      expect(response.status).toBe(400)
    })

    it('rechaza pagos de interés en préstamos sin interés', async () => {
      const cookie = await signInFreshUser()
      const { loanId } = await createLoan('500.00', cookie)

      const response = await payWithType(
        loanId,
        'interest',
        '10.00',
        todayDateOnly('UTC'),
        cookie,
      )

      expect(response.status).toBe(400)
    })

    it('cierra el préstamo solo cuando capital e interés quedan en cero', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createInterestLoan(cookie, dateMonthsAgo(1))
      const today = todayDateOnly('UTC')

      const capital = await payWithType(loanId, 'capital', '1000.00', today, cookie)
      expect(capital.status).toBe(201)
      const afterCapital = (await capital.json()) as { loan: { interestOwed: string } }
      expect(afterCapital.loan).toMatchObject({ balance: '0.00', status: 'active', paidAt: null })
      expect(Number(afterCapital.loan.interestOwed)).toBeGreaterThan(0)

      const interest = await payWithType(
        loanId,
        'interest',
        afterCapital.loan.interestOwed,
        today,
        cookie,
      )

      expect(interest.status).toBe(201)
      expect(await interest.json()).toMatchObject({
        loan: { balance: '0.00', interestOwed: '0.00', status: 'paid', paidAt: today },
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({
        activeCapital: '0.00',
        interestOwed: '0.00',
        interestPaid: afterCapital.loan.interestOwed,
        activeLoans: 0,
      })
      expect(profile.loans[0].payments.map((payment: { type: string }) => payment.type)).toEqual([
        'interest',
        'capital',
      ])
    })
  })

  describe('corrección de errores de digitación', () => {
    it('edita un préstamo sin pagos y recalcula el perfil', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createLoan('500.00', cookie)
      const loanDate = dateMonthsAgo(1)
      const dueDate = todayDateOnly('UTC')

      const response = await send(
        app,
        'PATCH',
        `/api/loans/${loanId}`,
        {
          scheme: 'simple',
          interestRate: '5.00',
          principal: '1000.00',
          loanDate,
          dueDate,
        },
        cookie,
      )

      expect(response.status).toBe(200)
      expect((await response.json()).loan).toMatchObject({
        id: loanId,
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        dueDate,
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({
        activeCapital: '1000.00',
        interestOwed: '50.00',
      })
      expect(profile.loans[0]).toMatchObject({
        principal: '1000.00',
        balance: '1000.00',
        interestRate: '5.00',
      })

      const list = await app.request('/api/borrowers', {
        headers: { cookie, 'x-time-zone': 'UTC' },
      })
      expect(await list.json()).toMatchObject({
        borrowers: [{ activeCapital: '1000.00', interestOwed: '50.00' }],
      })
    })

    it('rechaza editar o eliminar un préstamo que ya tiene pagos', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createLoan('500.00', cookie)
      expect((await pay(loanId, '100.00', '2026-11-26', cookie)).status).toBe(201)

      const update = await send(
        app,
        'PATCH',
        `/api/loans/${loanId}`,
        { principal: '600.00', loanDate: '2026-11-20' },
        cookie,
      )
      const remove = await send(app, 'DELETE', `/api/loans/${loanId}`, undefined, cookie)

      expect(update.status).toBe(400)
      expect(remove.status).toBe(400)
      expect((await profileOf(borrowerId, cookie)).loans[0]).toMatchObject({
        principal: '500.00',
        balance: '400.00',
      })
    })

    it('elimina un préstamo sin pagos y lo quita del perfil y del panel', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId } = await createLoan('500.00', cookie)
      const added = await request(
        app,
        `/api/borrowers/${borrowerId}/loans`,
        { principal: '250.00', loanDate: '2026-11-21' },
        cookie,
      )
      expect(added.status).toBe(201)

      const before = await profileOf(borrowerId, cookie)
      const toDelete = before.loans.find(
        (loan: { principal: string }) => loan.principal === '500.00',
      ) as { id: number }

      const response = await send(app, 'DELETE', `/api/loans/${toDelete.id}`, undefined, cookie)
      expect(response.status).toBe(200)

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({ activeCapital: '250.00', activeLoans: 1 })
      expect(profile.loans).toHaveLength(1)
      expect(profile.loans[0]).toMatchObject({ principal: '250.00' })

      const list = await app.request('/api/borrowers', { headers: { cookie } })
      expect(await list.json()).toMatchObject({
        borrowers: [{ activeCapital: '250.00', activeLoans: 1 }],
      })
    })

    it('no elimina un préstamo pagado aunque no tenga pagos registrados', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId } = await createLoan('500.00', cookie)
      await sequelize.query(
        `INSERT INTO loans (borrower_id, scheme, principal, loan_date, status, paid_at)
         VALUES ($borrowerId, 'none', '300.00', '2026-11-01', 'paid', '2026-11-10')`,
        { bind: { borrowerId } },
      )

      const profile = await profileOf(borrowerId, cookie)
      const paidLoan = profile.loans.find(
        (loan: { status: string }) => loan.status === 'paid',
      ) as { id: number }

      const response = await send(app, 'DELETE', `/api/loans/${paidLoan.id}`, undefined, cookie)

      expect(response.status).toBe(400)
      expect((await response.json()).message).toBe('No se puede eliminar un préstamo pagado')
      expect((await profileOf(borrowerId, cookie)).loans).toHaveLength(2)
    })

    it('anula un abono de capital y recalcula saldo, historial y panel', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createLoan('1000.00', cookie)
      const paymentResponse = await pay(loanId, '400.00', '2026-11-26', cookie)
      const { payment } = (await paymentResponse.json()) as { payment: { id: number } }

      const response = await send(
        app,
        'DELETE',
        `/api/loans/${loanId}/payments/${payment.id}`,
        undefined,
        cookie,
      )

      expect(response.status).toBe(200)
      expect((await response.json()).loan).toMatchObject({
        id: loanId,
        balance: '1000.00',
        status: 'active',
        paidAt: null,
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({ activeCapital: '1000.00' })
      expect(profile.loans[0]).toMatchObject({ balance: '1000.00', payments: [] })

      const list = await app.request('/api/borrowers', { headers: { cookie } })
      expect(await list.json()).toMatchObject({ borrowers: [{ activeCapital: '1000.00' }] })
    })

    it('reactiva un préstamo pagado al anular el pago que lo cerró', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createLoan('500.00', cookie)
      const paymentResponse = await pay(loanId, '500.00', '2026-11-26', cookie)
      const { payment } = (await paymentResponse.json()) as { payment: { id: number } }

      const response = await send(
        app,
        'DELETE',
        `/api/loans/${loanId}/payments/${payment.id}`,
        undefined,
        cookie,
      )

      expect(response.status).toBe(200)
      expect((await response.json()).loan).toMatchObject({
        balance: '500.00',
        interestOwed: '0.00',
        status: 'active',
        paidAt: null,
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({ activeCapital: '500.00', activeLoans: 1 })
      expect(profile.loans[0]).toMatchObject({
        status: 'active',
        paidAt: null,
        balance: '500.00',
        payments: [],
      })
    })

    it('anula un pago de interés y restaura las cuotas pendientes', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createInterestLoan(cookie, dateMonthsAgo(1))
      const response = await payWithType(
        loanId,
        'interest',
        '20.00',
        todayDateOnly('UTC'),
        cookie,
      )
      const { payment } = (await response.json()) as { payment: { id: number } }

      const voided = await send(
        app,
        'DELETE',
        `/api/loans/${loanId}/payments/${payment.id}`,
        undefined,
        cookie,
      )

      expect(voided.status).toBe(200)
      expect((await voided.json()).loan).toMatchObject({
        balance: '1000.00',
        interestOwed: '50.00',
        status: 'active',
      })

      const profile = await profileOf(borrowerId, cookie)
      expect(profile).toMatchObject({ interestOwed: '50.00', interestPaid: '0.00' })
      expect(profile.loans[0].installments[0]).toMatchObject({
        paid: false,
        paidAmount: '0.00',
      })
    })

    it('rechaza anular pagos inexistentes o de préstamos ajenos', async () => {
      const cookie = await signInFreshUser()
      const { borrowerId, loanId } = await createLoan('500.00', cookie)
      const paymentResponse = await pay(loanId, '100.00', '2026-11-26', cookie)
      const { payment } = (await paymentResponse.json()) as { payment: { id: number } }

      const missing = await send(
        app,
        'DELETE',
        `/api/loans/${loanId}/payments/999999`,
        undefined,
        cookie,
      )
      expect(missing.status).toBe(404)

      await sequelize.query(
        `INSERT INTO "user" (id, name, email, "emailVerified", "createdAt", "updatedAt", username)
         VALUES ($id, 'Otro', 'otro@cuotia.local', false, now(), now(), 'otro_usuario')`,
        { bind: { id: 'otro-usuario' } },
      )
      await sequelize.query('UPDATE borrowers SET user_id = $userId WHERE id = $borrowerId', {
        bind: { userId: 'otro-usuario', borrowerId },
      })

      const foreign = await send(
        app,
        'DELETE',
        `/api/loans/${loanId}/payments/${payment.id}`,
        undefined,
        cookie,
      )
      expect(foreign.status).toBe(404)
    })

    it('rechaza ids inválidos y exige sesión para editar, eliminar y anular', async () => {
      const cookie = await signInFreshUser()
      const { loanId } = await createLoan('500.00', cookie)

      expect(
        (await send(app, 'PATCH', '/api/loans/abc', { principal: '100.00' }, cookie)).status,
      ).toBe(400)
      expect((await send(app, 'DELETE', '/api/loans/0', undefined, cookie)).status).toBe(400)
      expect(
        (
          await send(app, 'DELETE', `/api/loans/${loanId}/payments/abc`, undefined, cookie)
        ).status,
      ).toBe(400)
      expect((await send(app, 'PATCH', `/api/loans/${loanId}`, {}, undefined)).status).toBe(401)
      expect((await send(app, 'DELETE', `/api/loans/${loanId}`, undefined)).status).toBe(401)
      expect(
        (await send(app, 'DELETE', `/api/loans/${loanId}/payments/1`, undefined)).status,
      ).toBe(401)
    })
  })
})
