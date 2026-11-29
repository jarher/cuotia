import { describe, expect, it } from 'vitest'
import { borrowerStatus, collectionStatus, type LoanForStatus } from './status.js'

const today = '2026-11-26'

function loan(overrides: Partial<LoanForStatus> = {}): LoanForStatus {
  return {
    status: 'active',
    dueDate: null,
    balance: '100.00',
    ...overrides,
  }
}

describe('estado de cobro de capital', () => {
  it('considera al día un préstamo con fecha libre', () => {
    expect(collectionStatus(loan(), today)).toBe('up_to_date')
  })

  it('considera al día un préstamo con fecha futura', () => {
    expect(collectionStatus(loan({ dueDate: '2026-11-27' }), today)).toBe('up_to_date')
  })

  it('marca cobro hoy cuando la fecha pactada es hoy', () => {
    expect(collectionStatus(loan({ dueDate: today }), today)).toBe('due_today')
  })

  it('marca mora cuando la fecha pactada ya pasó y queda saldo', () => {
    expect(collectionStatus(loan({ dueDate: '2026-11-25' }), today)).toBe('overdue')
  })

  it('no marca mora ni cobro en préstamos pagados o sin saldo', () => {
    expect(
      collectionStatus(loan({ status: 'paid', dueDate: '2026-11-20' }), today),
    ).toBeNull()
    expect(collectionStatus(loan({ dueDate: '2026-11-20', balance: '0.00' }), today)).toBeNull()
  })

  it('da prioridad a la mora sobre el cobro de hoy', () => {
    const loans = [
      loan({ dueDate: today }),
      loan({ dueDate: '2026-11-25', balance: '50.00' }),
    ]

    expect(borrowerStatus(loans, today)).toBe('overdue')
  })

  it('da prioridad al cobro de hoy sobre el estado al día', () => {
    const loans = [loan(), loan({ dueDate: today, balance: '50.00' })]

    expect(borrowerStatus(loans, today)).toBe('due_today')
  })

  it('ignora préstamos pagados al calcular el estado del prestatario', () => {
    const loans = [
      loan({ status: 'paid', dueDate: '2026-11-20' }),
      loan({ dueDate: '2026-12-20' }),
    ]

    expect(borrowerStatus(loans, today)).toBe('up_to_date')
  })
})

describe('estado de cobro de intereses', () => {
  it('marca mora por interés vencido con fecha libre', () => {
    expect(collectionStatus(loan({ overdueInterest: '50.00' }), today)).toBe('overdue')
  })

  it('marca cobro hoy por interés que vence hoy', () => {
    expect(collectionStatus(loan({ dueTodayInterest: '50.00' }), today)).toBe('due_today')
  })

  it('marca mora por interés vencido aunque el capital esté saldado', () => {
    expect(
      collectionStatus(loan({ balance: '0.00', overdueInterest: '50.00' }), today),
    ).toBe('overdue')
  })

  it('no marca mora por una cuota que vence hoy', () => {
    expect(collectionStatus(loan({ dueTodayInterest: '50.00' }), today)).toBe('due_today')
  })

  it('sigue sin estado a los préstamos pagados', () => {
    expect(
      collectionStatus(loan({ status: 'paid', overdueInterest: '50.00' }), today),
    ).toBeNull()
  })

  it('da prioridad a la mora de interés sobre el cobro de capital de hoy', () => {
    const loans = [loan({ dueDate: today }), loan({ overdueInterest: '50.00' })]

    expect(borrowerStatus(loans, today)).toBe('overdue')
  })
})
