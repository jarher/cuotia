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

function request(app: Hono, path: string, body: unknown, cookie: string) {
  return app.request(path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie,
      'x-time-zone': 'UTC',
    },
    body: JSON.stringify(body),
  })
}

function profileOf(borrowerId: number, cookie: string) {
  return app.request(`/api/borrowers/${borrowerId}`, {
    headers: { cookie, 'x-time-zone': 'UTC' },
  })
}

function shiftDays(date: string, days: number): string {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd')
}

function monthsAgo(date: string, months: number): string {
  return format(subMonths(parseISO(date), months), 'yyyy-MM-dd')
}

function nextMonth(date: string): string {
  return format(addMonths(parseISO(date), 1), 'yyyy-MM-dd')
}

async function signInFreshUser() {
  expect((await signUp(app, 'prestamista')).status).toBe(200)
  return signInCookie(app, 'prestamista')
}

async function createSimpleLoan(
  cookie: string,
  loan: Record<string, string>,
): Promise<{ borrowerId: number; loanId: number }> {
  const response = await request(
    app,
    '/api/borrowers',
    { name: 'Carlos Pérez', loan: { scheme: 'simple', interestRate: '5.00', ...loan } },
    cookie,
  )
  expect(response.status).toBe(201)

  const { borrower } = (await response.json()) as { borrower: { id: number } }
  const profile = await profileOf(borrower.id, cookie)
  const body = (await profile.json()) as {
    borrower: { loans: { id: number }[] }
  }

  return { borrowerId: borrower.id, loanId: body.borrower.loans[0]?.id as number }
}

describe('interés simple y fecha pactada', () => {
  beforeAll(async () => {
    await migrateDomain(sequelize)
  })

  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('crea un préstamo con interés simple y expone sus cuotas y el interés adeudado', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = monthsAgo(today, 1)

    const { borrowerId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate,
    })

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        interestOwed: string
        loans: {
          scheme: string
          interestRate: string
          interestOwed: string
          installments: { number: number; dueDate: string; amount: string }[]
          nextInstallment: { amount: string } | null
        }[]
      }
    }
    const loan = borrower.loans[0]

    expect(borrower.interestOwed).toBe('50.00')
    expect(loan).toMatchObject({
      scheme: 'simple',
      interestRate: '5.00',
      interestOwed: '50.00',
    })
    expect(loan.installments[0]).toMatchObject({
      number: 1,
      dueDate: nextMonth(loanDate),
      amount: '50.00',
    })
    expect(loan.nextInstallment?.amount).toBe('50.00')
  })

  it('muestra la cuota truncada y el cobro combinado en la fecha pactada', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = monthsAgo(today, 2)

    const { borrowerId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate,
      dueDate: today,
    })

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: {
          installments: { dueDate: string; amount: string }[]
          interestOwed: string
          collectionDue: {
            date: string
            capital: string
            interest: string
            total: string
          } | null
        }[]
      }
    }
    const loan = borrower.loans[0]

    expect(borrower.status).toBe('overdue')
    expect(loan.installments.slice(0, 2)).toMatchObject([
      { dueDate: nextMonth(loanDate), amount: '50.00' },
      { dueDate: today, amount: '50.00' },
    ])
    expect(loan.interestOwed).toBe('100.00')
    expect(loan.collectionDue).toEqual({
      date: today,
      capital: '1000.00',
      interest: '100.00',
      total: '1100.00',
    })
  })

  it('muestra en mora una cuota vencida sin pagar con fecha libre', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = shiftDays(monthsAgo(today, 1), -1)

    const { borrowerId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate,
    })

    const list = await app.request('/api/borrowers', {
      headers: { cookie, 'x-time-zone': 'UTC' },
    })
    expect(await list.json()).toMatchObject({
      borrowers: [{ status: 'overdue', interestOwed: '50.00' }],
    })

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: {
          collectionStatus: string
          interestOwed: string
          overdueAmounts: { capital: string; interest: string; total: string } | null
        }[]
      }
    }

    expect(borrower.status).toBe('overdue')
    expect(borrower.loans[0]).toMatchObject({
      collectionStatus: 'overdue',
      interestOwed: '50.00',
      overdueAmounts: { capital: '1000.00', interest: '50.00', total: '1050.00' },
    })
  })

  it('mantiene la mora de interés cuando el capital ya está saldado', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId, loanId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate: shiftDays(monthsAgo(today, 1), -1),
    })

    const paid = await request(
      app,
      `/api/loans/${loanId}/payments`,
      { type: 'capital', amount: '1000.00', paidOn: today },
      cookie,
    )
    expect(paid.status).toBe(201)

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: {
          collectionStatus: string | null
          overdueAmounts: { capital: string; interest: string; total: string } | null
        }[]
      }
    }

    expect(borrower.status).toBe('overdue')
    expect(borrower.loans[0]).toMatchObject({
      collectionStatus: 'overdue',
      overdueAmounts: { capital: '0.00', interest: '100.00', total: '100.00' },
    })
  })

  it('genera una sola cuota si la fecha pactada cae antes del primer mes', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    const { borrowerId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate: shiftDays(today, -15),
      dueDate: today,
    })

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        loans: {
          installments: { dueDate: string; amount: string }[]
          interestOwed: string
        }[]
      }
    }

    expect(borrower.loans[0].installments).toMatchObject([
      { dueDate: today, amount: '50.00' },
    ])
    expect(borrower.loans[0].interestOwed).toBe('50.00')
  })

  it('suma el interés adeudado de los préstamos activos en el listado', async () => {
    const cookie = await signInFreshUser()
    const loanDate = monthsAgo(todayDateOnly('UTC'), 1)

    const { borrowerId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate,
    })
    const added = await request(
      app,
      `/api/borrowers/${borrowerId}/loans`,
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate,
      },
      cookie,
    )
    expect(added.status).toBe(201)
    expect((await added.json()).loan).toMatchObject({
      scheme: 'simple',
      interestRate: '5.00',
    })

    const list = await app.request('/api/borrowers', {
      headers: { cookie, 'x-time-zone': 'UTC' },
    })

    expect(await list.json()).toMatchObject({
      borrowers: [{ interestOwed: '100.00', activeLoans: 2 }],
    })
  })

  it('no cierra un préstamo con interés si aún queda interés adeudado', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId, loanId } = await createSimpleLoan(cookie, {
      principal: '1000.00',
      loanDate: monthsAgo(today, 1),
    })

    const response = await request(
      app,
      `/api/loans/${loanId}/payments`,
      { type: 'capital', amount: '1000.00', paidOn: today },
      cookie,
    )

    expect(response.status).toBe(201)
    expect((await response.json()).loan).toMatchObject({
      balance: '0.00',
      interestOwed: '50.00',
      status: 'active',
      paidAt: null,
    })

    const profile = await profileOf(borrowerId, cookie)
    const { borrower } = (await profile.json()) as {
      borrower: { loans: { status: string; balance: string }[] }
    }
    expect(borrower.loans[0]).toMatchObject({ status: 'active', balance: '0.00' })
  })

  it.each([
    ['sin tasa', { scheme: 'simple' }],
    ['tasa cero', { scheme: 'simple', interestRate: '0.00' }],
    ['tasa negativa', { scheme: 'simple', interestRate: '-5.00' }],
    ['tasa con tres decimales', { scheme: 'simple', interestRate: '5.005' }],
    ['tasa mayor a 999.99', { scheme: 'simple', interestRate: '1000.00' }],
    ['tasa con esquema sin interés', { scheme: 'none', interestRate: '5.00' }],
  ])('rechaza %s', async (_label, overrides) => {
    const cookie = await signInFreshUser()

    const response = await request(
      app,
      '/api/borrowers',
      {
        name: 'Ana',
        loan: {
          principal: '1000.00',
          loanDate: todayDateOnly('UTC'),
          ...overrides,
        },
      },
      cookie,
    )

    expect(response.status).toBe(400)
  })
})
