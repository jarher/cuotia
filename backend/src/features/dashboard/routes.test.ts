import { addDays, addMonths, format, parseISO, subMonths } from 'date-fns'
import type { Hono } from 'hono'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { migrateDomain } from '../../migrations/index.js'
import { todayDateOnly } from '../../shared/date.js'
import { createTestApp, signUp } from '../../testing.js'

const { app, sequelize, close } = createTestApp()

type Alert = {
  loanId: number
  borrowerId: number
  borrowerName: string
  dueDate: string
  capital: string
  interest: string
  total: string
}

type Dashboard = {
  activeCapital: string
  interestEarned: string
  activeLoans: number
  overdueLoans: number
  alerts: {
    today: Alert[]
    overdue: Alert[]
  }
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

async function loanIdsOf(borrowerId: number, cookie: string): Promise<number[]> {
  const profile = await app.request(`/api/borrowers/${borrowerId}`, {
    headers: { cookie, 'x-time-zone': 'UTC' },
  })
  const body = (await profile.json()) as { borrower: { loans: { id: number }[] } }

  return body.borrower.loans.map((loan) => loan.id).sort((left, right) => left - right)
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

function nextMonth(date: string): string {
  return format(addMonths(parseISO(date), 1), 'yyyy-MM-dd')
}

function emptyAlerts(): Dashboard['alerts'] {
  return { today: [], overdue: [] }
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
      alerts: emptyAlerts(),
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
      alerts: emptyAlerts(),
    })
  })

  it('cuenta la mora de interés con fecha libre', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = shiftDays(monthsAgo(today, 1), -1)
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate,
      },
      cookie,
    )

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '1000.00',
      interestEarned: '0.00',
      activeLoans: 1,
      overdueLoans: 1,
      alerts: {
        today: [],
        overdue: [
          {
            loanId,
            borrowerId,
            borrowerName: 'Carlos Pérez',
            dueDate: nextMonth(loanDate),
            capital: '1000.00',
            interest: '50.00',
            total: '1050.00',
          },
        ],
      },
    })
  })

  it('cuenta la mora de capital sin incluir préstamos al día', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const dueDate = shiftDays(today, -1)
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(today, -2),
        dueDate,
      },
      cookie,
    )
    expect((await addLoan(borrowerId, { scheme: 'none', principal: '300.00', loanDate: today }, cookie)).status).toBe(201)

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '800.00',
      interestEarned: '0.00',
      activeLoans: 2,
      overdueLoans: 1,
      alerts: {
        today: [],
        overdue: [
          {
            loanId,
            borrowerId,
            borrowerName: 'Carlos Pérez',
            dueDate,
            capital: '500.00',
            interest: '0.00',
            total: '500.00',
          },
        ],
      },
    })
  })

  it('cuenta cada préstamo en mora aunque sean del mismo prestatario', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const dueDate = shiftDays(today, -1)

    const { borrowerId } = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(today, -2),
        dueDate,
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
            dueDate,
          },
          cookie,
        )
      ).status,
    ).toBe(201)
    const [firstLoanId, secondLoanId] = await loanIdsOf(borrowerId, cookie)

    expect((await dashboardOf(cookie)).overdueLoans).toBe(2)
    expect((await dashboardOf(cookie)).alerts).toEqual({
      today: [],
      overdue: [
        {
          loanId: firstLoanId,
          borrowerId,
          borrowerName: 'Carlos Pérez',
          dueDate,
          capital: '500.00',
          interest: '0.00',
          total: '500.00',
        },
        {
          loanId: secondLoanId,
          borrowerId,
          borrowerName: 'Carlos Pérez',
          dueDate,
          capital: '300.00',
          interest: '0.00',
          total: '300.00',
        },
      ],
    })
  })

  it('calcula la mora con la zona horaria enviada por el navegador', async () => {
    const cookie = await signInFreshUser()
    const dueDate = shiftDays(todayDateOnly('Pacific/Kiritimati'), -1)

    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(dueDate, -2),
        dueDate,
      },
      cookie,
      'Pacific/Kiritimati',
    )

    expect(await dashboardOf(cookie, 'Pacific/Kiritimati')).toEqual({
      activeCapital: '500.00',
      interestEarned: '0.00',
      activeLoans: 1,
      overdueLoans: 1,
      alerts: {
        today: [],
        overdue: [
          {
            loanId,
            borrowerId,
            borrowerName: 'Carlos Pérez',
            dueDate,
            capital: '500.00',
            interest: '0.00',
            total: '500.00',
          },
        ],
      },
    })
    expect(await dashboardOf(cookie, 'Pacific/Honolulu')).toEqual({
      activeCapital: '500.00',
      interestEarned: '0.00',
      activeLoans: 1,
      overdueLoans: 0,
      alerts: {
        today: [
          {
            loanId,
            borrowerId,
            borrowerName: 'Carlos Pérez',
            dueDate: todayDateOnly('Pacific/Honolulu'),
            capital: '500.00',
            interest: '0.00',
            total: '500.00',
          },
        ],
        overdue: [],
      },
    })
  })

  it('incluye el cobro combinado de capital e interés en la fecha pactada', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate: monthsAgo(today, 1),
        dueDate: today,
      },
      cookie,
    )

    expect(await dashboardOf(cookie)).toEqual({
      activeCapital: '1000.00',
      interestEarned: '0.00',
      activeLoans: 1,
      overdueLoans: 0,
      alerts: {
        today: [
          {
            loanId,
            borrowerId,
            borrowerName: 'Carlos Pérez',
            dueDate: today,
            capital: '1000.00',
            interest: '50.00',
            total: '1050.00',
          },
        ],
        overdue: [],
      },
    })
  })

  it('incluye el cobro de solo interés con fecha libre', async () => {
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

    expect((await dashboardOf(cookie)).alerts).toEqual({
      today: [
        {
          loanId,
          borrowerId,
          borrowerName: 'Carlos Pérez',
          dueDate: today,
          capital: '0.00',
          interest: '50.00',
          total: '50.00',
        },
      ],
      overdue: [],
    })
  })

  it('no duplica en cobros de hoy un préstamo que ya está en mora', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = monthsAgo(today, 2)
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate,
      },
      cookie,
    )

    expect((await dashboardOf(cookie)).alerts).toEqual({
      today: [],
      overdue: [
        {
          loanId,
          borrowerId,
          borrowerName: 'Carlos Pérez',
          dueDate: nextMonth(loanDate),
          capital: '1000.00',
          interest: '100.00',
          total: '1100.00',
        },
      ],
    })
  })

  it('refleja pagos parciales en la alerta de mora', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const loanDate = shiftDays(monthsAgo(today, 1), -1)
    const { borrowerId, loanId } = await createLoan(
      {
        scheme: 'simple',
        interestRate: '5.00',
        principal: '1000.00',
        loanDate,
      },
      cookie,
    )

    expect(
      (
        await post(
          `/api/loans/${loanId}/payments`,
          { type: 'interest', amount: '20.00', paidOn: today },
          cookie,
        )
      ).status,
    ).toBe(201)
    expect(
      (
        await post(
          `/api/loans/${loanId}/payments`,
          { type: 'capital', amount: '200.00', paidOn: today },
          cookie,
        )
      ).status,
    ).toBe(201)

    expect((await dashboardOf(cookie)).alerts).toEqual({
      today: [],
      overdue: [
        {
          loanId,
          borrowerId,
          borrowerName: 'Carlos Pérez',
          dueDate: nextMonth(loanDate),
          capital: '800.00',
          interest: '30.00',
          total: '830.00',
        },
      ],
    })
  })

  it('excluye préstamos pagados de las alertas', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { loanId } = await createLoan(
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
        await post(
          `/api/loans/${loanId}/payments`,
          { type: 'capital', amount: '500.00', paidOn: today },
          cookie,
        )
      ).status,
    ).toBe(201)

    expect((await dashboardOf(cookie)).alerts).toEqual(emptyAlerts())
  })

  it('ordena las moras por la fecha más antigua', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const olderDueDate = shiftDays(today, -3)
    const newerDueDate = shiftDays(today, -1)

    const older = await createLoan(
      {
        scheme: 'none',
        principal: '500.00',
        loanDate: shiftDays(olderDueDate, -1),
        dueDate: olderDueDate,
      },
      cookie,
    )
    const newer = await createLoan(
      {
        scheme: 'none',
        principal: '300.00',
        loanDate: shiftDays(newerDueDate, -1),
        dueDate: newerDueDate,
      },
      cookie,
    )

    expect((await dashboardOf(cookie)).alerts.overdue.map((alert) => alert.loanId)).toEqual([
      older.loanId,
      newer.loanId,
    ])
  })

  it('exige una sesión activa', async () => {
    const response = await app.request('/api/dashboard')

    expect(response.status).toBe(401)
  })
})
