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

function request(
  app: Hono,
  path: string,
  body: unknown,
  cookie: string,
  timeZone = 'UTC',
) {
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

function profileOf(borrowerId: number, cookie: string, timeZone = 'UTC') {
  return app.request(`/api/borrowers/${borrowerId}`, {
    headers: { cookie, 'x-time-zone': timeZone },
  })
}

function shiftDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00.000Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

type LoanInput = {
  principal: string
  loanDate: string
  dueDate?: string
}

async function createLoan(input: LoanInput, cookie: string, timeZone = 'UTC') {
  const response = await request(
    app,
    '/api/borrowers',
    { name: 'Carlos Pérez', loan: input },
    cookie,
    timeZone,
  )
  expect(response.status).toBe(201)

  const { borrower } = (await response.json()) as { borrower: { id: number } }
  const profile = await profileOf(borrower.id, cookie, timeZone)
  const body = (await profile.json()) as {
    borrower: { loans: { id: number }[] }
  }

  return { borrowerId: borrower.id, loanId: body.borrower.loans[0]?.id as number }
}

async function signInFreshUser() {
  expect((await signUp(app, 'prestamista')).status).toBe(200)
  return signInCookie(app, 'prestamista')
}

describe('fecha de pago y estado de cobro', () => {
  beforeAll(async () => {
    await migrateDomain(sequelize)
  })

  beforeEach(async () => {
    await sequelize.query('TRUNCATE "user" CASCADE')
  })

  afterAll(close)

  it('guarda la fecha pactada al crear el préstamo y muestra cobro hoy', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId } = await createLoan(
      { principal: '500.00', loanDate: shiftDays(today, -2), dueDate: today },
      cookie,
    )

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: { dueDate: string | null; collectionStatus: string | null }[]
      }
    }

    expect(borrower.status).toBe('due_today')
    expect(borrower.loans[0]).toMatchObject({
      dueDate: today,
      collectionStatus: 'due_today',
    })
  })

  it('agrega la fecha pactada a un préstamo existente', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    const created = await request(
      app,
      '/api/borrowers',
      { name: 'María Gómez', loan: { principal: '500.00', loanDate: shiftDays(today, -2) } },
      cookie,
    )
    const { borrower } = (await created.json()) as { borrower: { id: number } }

    const added = await request(
      app,
      `/api/borrowers/${borrower.id}/loans`,
      {
        principal: '250.00',
        loanDate: shiftDays(today, -2),
        dueDate: today,
      },
      cookie,
    )

    expect(added.status).toBe(201)
    expect((await added.json()).loan).toMatchObject({ dueDate: today })

    const profile = await profileOf(borrower.id, cookie)
    const body = (await profile.json()) as {
      borrower: {
        status: string
        loans: { dueDate: string | null; collectionStatus: string | null }[]
      }
    }
    expect(body.borrower.status).toBe('due_today')
    expect(body.borrower.loans[0]).toMatchObject({ dueDate: today, collectionStatus: 'due_today' })
  })

  it('muestra mora cuando la fecha pasó y aún queda saldo', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId } = await createLoan(
      {
        principal: '500.00',
        loanDate: shiftDays(today, -3),
        dueDate: shiftDays(today, -1),
      },
      cookie,
    )

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: { collectionStatus: string | null }[]
      }
    }

    expect(borrower.status).toBe('overdue')
    expect(borrower.loans[0].collectionStatus).toBe('overdue')
  })

  it('no genera mora cuando el préstamo vencido ya está pagado', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId, loanId } = await createLoan(
      {
        principal: '500.00',
        loanDate: shiftDays(today, -3),
        dueDate: shiftDays(today, -1),
      },
      cookie,
    )

    const payment = await request(
      app,
      `/api/loans/${loanId}/payments`,
      { type: 'capital', amount: '500.00', paidOn: today },
      cookie,
    )
    expect(payment.status).toBe(201)

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: { status: string; collectionStatus: string | null; balance: string }[]
      }
    }

    expect(borrower.status).toBe('up_to_date')
    expect(borrower.loans[0]).toMatchObject({
      status: 'paid',
      balance: '0.00',
      collectionStatus: null,
    })
  })

  it('trata la fecha libre como al día y nunca genera mora', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId } = await createLoan(
      { principal: '500.00', loanDate: shiftDays(today, -30) },
      cookie,
    )

    const response = await profileOf(borrowerId, cookie)
    const { borrower } = (await response.json()) as {
      borrower: {
        status: string
        loans: { dueDate: string | null; collectionStatus: string | null }[]
      }
    }

    expect(borrower.status).toBe('up_to_date')
    expect(borrower.loans[0]).toMatchObject({ dueDate: null, collectionStatus: 'up_to_date' })
  })

  it('da prioridad a la mora sobre el cobro de hoy en el listado', async () => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')
    const { borrowerId } = await createLoan(
      { principal: '500.00', loanDate: shiftDays(today, -2), dueDate: today },
      cookie,
    )

    const added = await request(
      app,
      `/api/borrowers/${borrowerId}/loans`,
      {
        principal: '250.00',
        loanDate: shiftDays(today, -3),
        dueDate: shiftDays(today, -1),
      },
      cookie,
    )
    expect(added.status).toBe(201)

    const list = await app.request('/api/borrowers', {
      headers: { cookie, 'x-time-zone': 'UTC' },
    })
    expect(await list.json()).toMatchObject({ borrowers: [{ status: 'overdue' }] })

    const profile = await profileOf(borrowerId, cookie)
    const { borrower } = (await profile.json()) as { borrower: { status: string } }
    expect(borrower.status).toBe('overdue')
  })

  it('calcula el estado con la zona horaria enviada por el usuario', async () => {
    const cookie = await signInFreshUser()
    const kiritimatiToday = todayDateOnly('Pacific/Kiritimati')
    const { borrowerId } = await createLoan(
      {
        principal: '500.00',
        loanDate: shiftDays(kiritimatiToday, -2),
        dueDate: kiritimatiToday,
      },
      cookie,
      'Pacific/Kiritimati',
    )

    const inKiritimati = await profileOf(borrowerId, cookie, 'Pacific/Kiritimati')
    const kiritimatiBody = (await inKiritimati.json()) as {
      borrower: { status: string }
    }
    expect(kiritimatiBody.borrower.status).toBe('due_today')

    const inHonolulu = await profileOf(borrowerId, cookie, 'Pacific/Honolulu')
    const honoluluBody = (await inHonolulu.json()) as {
      borrower: { status: string }
    }
    expect(honoluluBody.borrower.status).toBe('up_to_date')
  })

  it.each([
    ['fecha igual a la del préstamo', (today: string) => today, (today: string) => today],
    ['fecha anterior a la del préstamo', (today: string) => today, (today: string) => shiftDays(today, -1)],
    ['fecha inválida', (today: string) => shiftDays(today, -1), () => '26-11-2026'],
    ['fecha vacía', (today: string) => shiftDays(today, -1), () => ''],
  ])('rechaza %s como fecha de pago', async (_label, loanDateOf, dueDateOf) => {
    const cookie = await signInFreshUser()
    const today = todayDateOnly('UTC')

    const response = await request(
      app,
      '/api/borrowers',
      {
        name: 'Ana',
        loan: {
          principal: '100.00',
          loanDate: loanDateOf(today),
          dueDate: dueDateOf(today),
        },
      },
      cookie,
    )

    expect(response.status).toBe(400)
  })
})
