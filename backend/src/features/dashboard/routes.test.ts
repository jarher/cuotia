import { addDays, format, parseISO, subMonths } from 'date-fns'
import type { Hono } from 'hono'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrateDomain } from '../../migrations/index.js'
import { todayDateOnly } from '../../shared/date.js'
import { createTestApp, signUp } from '../../testing.js'

const { app, sequelize, close } = createTestApp()

type Dashboard = {
  activeCapital: string
  interestEarned: string
  activeLoans: number
  overdueLoans: number
}

type LoanInput = {
  scheme: 'simple' | 'none'
  interestRate?: string
  principal: string
  loanDate: string
  dueDate?: string
}

async function signInFreshUser(): Promise<string> {
  expect((await signUp(app, 'prestamista')).status).toBe(200)

  const response = await app.request('/api/auth/sign-in/username', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'prestamista', password: 'clave-segura-123' }),
  })
  expect(response.status).toBe(200)

  return (response.headers.get('set-cookie') ?? '').split(';')[0] ?? ''
}

function post(path: string, body: unknown, cookie: string, timeZone = 'UTC') {
  return app.request(path, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie,
      'x-time-zone': timeZone,
    },
    body: JSON.stringify(body),
  })
}

async function dashboardOf(cookie: string, timeZone = 'UTC'): Promise<Dashboard> {
  const response = await app.request('/api/dashboard', {
    headers: { cookie, 'x-time-zone': timeZone },
  })
  expect(response.status).toBe(200)

  const body = (await response.json()) as { dashboard: Dashboard }
  return body.dashboard
}

async function createLoan(
  loan: LoanInput,
  cookie: string,
  timeZone = 'UTC',
): Promise<{ borrowerId: number; loanId: number }> {
  const created = await post(
    '/api/borrowers',
    { name: 'Carlos Pérez', loan },
    cookie,
    timeZone,
  )
  expect(created.status).toBe(201)

  const { borrower } = (await created.json()) as { borrower: { id: number } }
  const profile = await app.request(`/api/borrowers/${borrower.id}`, {
    headers: { cookie, 'x-time-zone': timeZone },
  })
  const body = (await profile.json()) as { borrower: { loans: { id: number }[] } }

  return { borrowerId: borrower.id, loanId: body.borrower.loans[0]?.id as number }
}

function addLoan(borrowerId: number, loan: LoanInput, cookie: string) {
  return post(`/api/borrowers/${borrowerId}/loans`, loan, cookie)
}

function shiftDays(date: string, days: number): string {
  return format(addDays(parseISO(date), days), 'yyyy-MM-dd')
}

function monthsAgo(date: string, months: number): string {
  return format(subMonths(parseISO(date), months), 'yyyy-MM-dd')
}

describe('dashboard', () => {
  beforeAll(async () => {
    await migrateDomain(sequelize)
  })

  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('muestra ceros cuando no hay préstamos', async () => {
    const cookie = await signInFreshUser()

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '0.00',
      interestEarned: '0.00',
      activeLoans: 0,
      overdueLoans: 0,
    })
  })

  it('cuenta el interés de préstamos pagados sin incluir su capital', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate: monthsAgo(today, 1),
      },
      cookie,
    )

    for (const amount of ['20.00', '30.00']) {
      const response = await post(
        `/api/loans/${loanId}/payments`,
        { type: 'interest', amount, paidOn: today },
        cookie,
      )
      expect(response.status).toBe(201)
    }
    const payoff = await post(
      `/api/loans/${loanId}/payments`,
      { type: 'capital', amount: '1000.00', paidOn: today },
      cookie,
    )
    expect(payoff.status).toBe(201)

    expect((await addLoan(borrowerId, { scheme: 'none', principal: '500.00', loanDate: today }, cookie)).status).toBe(201)

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '500.00',
      interestEarned: '50.00',
      activeLoans: 1,
      overdueLoans: 0,
    })
  })

  it('cuenta la mora de interés con fecha libre', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate: shiftDays(monthsAgo(today, 1), -1),
      },
      cookie,
    )

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '1000.00',
      interestEarned: '0.00',
      activeLoans: 1,
      overdueLoans: 1,
    })
  })

  it('cuenta la mora de capital sin incluir préstamos al día', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    const { borrowerId } = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(today, -2),
        dueDate: shiftDays(today, -1),
      },
      cookie,
    )
    expect((await addLoan(borrowerId, { scheme: 'none', principal: '300.00', loanDate: today }, cookie)).status).toBe(201)

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '800.00',
      interestEarned: '0.00',
      activeLoans: 2,
      overdueLoans: 1,
    })
  })

  it('cuenta cada préstamo en mora aunque sean del mismo prestatario', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    const { borrowerId } = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(today, -2),
        dueDate: shiftDays(today, -1),
      },
      cookie,
    )
    expect(
      (
        await addLoan(
          borrowerId,
          {
            scheme: 'none',
            principal: '300.00',
            loanDate: shiftDays(today, -3),
            dueDate: shiftDays(today, -1),
          },
          cookie,
        )
      ).status,
    ).toBe(201)

    expect((await dashboardOf(cookie)).overdueLoans).toBe(2)
  })

  it('calcula la mora con la zona horaria enviada por el navegador', async () => {
    const cookie = await signInFreshUser()
    const dueDate = shiftDays(todayDateOnly('Pacific/Kiritimati'), -1)

    await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(dueDate, -2),
        dueDate,
      },
      cookie,
      'Pacific/Kiritimati',
    )

    expect((await dashboardOf(cookie, 'Pacific/Kiritimati')).overdueLoans).toBe(1)
    expect((await dashboardOf(cookie, 'Pacific/Honolulu')).overdueLoans).toBe(0)
  })

  it('exige una sesión activa', async () => {
    const response = await app.request('/api/dashboard')

    expect(response.status).toBe(401)
  })
})
