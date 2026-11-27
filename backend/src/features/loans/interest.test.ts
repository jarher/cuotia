import { describe, expect, it } from 'vitest'
import { interestSchedule, type InterestScheduleInput } from './interest.js'

function schedule(overrides: Partial<InterestScheduleInput> = {}) {
  return interestSchedule({
    scheme: 'simple',
    principal: '1000.00',
    interestRate: '5.00',
    loanDate: '2026-01-10',
    dueDate: null,
    capitalPayments: [],
    interestPayments: [],
    today: '2026-02-10',
    ...overrides,
  })
}

describe('cuotas de interés simple', () => {
  it('genera la primera cuota al completar el primer mes con fecha libre', () => {
    const result = schedule()

    expect(result.installments[0]).toMatchObject({
      number: 1,
      periodStart: '2026-01-10',
      dueDate: '2026-02-10',
      amount: '50.00',
    })
    expect(result.interestOwed).toBe('50.00')
    expect(result.nextInstallment).toEqual({
      number: 1,
      dueDate: '2026-02-10',
      amount: '50.00',
    })
  })

  it('calcula cada vencimiento desde la fecha original del préstamo', () => {
    const result = schedule({
      loanDate: '2026-01-31',
      today: '2026-04-30',
    })

    expect(result.installments.slice(0, 3).map((item) => item.dueDate)).toEqual([
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ])
  })

  it('usa el último día de febrero en año bisiesto', () => {
    const result = schedule({
      loanDate: '2028-01-31',
      today: '2028-02-29',
    })

    expect(result.installments[0].dueDate).toBe('2028-02-29')
  })

  it('trunca el último período en la fecha pactada', () => {
    const result = schedule({
      dueDate: '2026-02-25',
      today: '2026-02-25',
    })

    expect(result.installments.slice(0, 2)).toMatchObject([
      { number: 1, dueDate: '2026-02-10', amount: '50.00' },
      { number: 2, dueDate: '2026-02-25', amount: '50.00' },
    ])
    expect(result.installments).toHaveLength(2)
    expect(result.interestOwed).toBe('100.00')
  })

  it('genera una sola cuota cuando la fecha pactada cae antes del primer mes', () => {
    const result = schedule({
      dueDate: '2026-01-25',
      today: '2026-01-25',
    })

    expect(result.installments).toMatchObject([
      { number: 1, dueDate: '2026-01-25', amount: '50.00' },
    ])
    expect(result.interestOwed).toBe('50.00')
  })

  it('continúa generando cuotas después de la fecha pactada si queda capital', () => {
    const result = schedule({
      dueDate: '2026-02-25',
      today: '2026-03-15',
    })

    expect(result.installments.slice(0, 3)).toMatchObject([
      { dueDate: '2026-02-10', amount: '50.00' },
      { dueDate: '2026-02-25', amount: '50.00' },
      { dueDate: '2026-04-10', amount: '50.00' },
    ])
  })

  it('redondea cada cuota con half-up', () => {
    const result = schedule({
      principal: '333.33',
      interestRate: '3.50',
      today: '2026-02-10',
    })

    expect(result.installments[0].amount).toBe('11.67')
  })

  it('reduce la base del período siguiente cuando el abono fue antes de su inicio', () => {
    const result = schedule({
      capitalPayments: [{ amount: '400.00', paidOn: '2026-02-15' }],
      today: '2026-04-10',
    })

    expect(result.installments.slice(0, 3)).toMatchObject([
      { number: 1, dueDate: '2026-02-10', amount: '50.00' },
      { number: 2, dueDate: '2026-03-10', amount: '50.00' },
      { number: 3, dueDate: '2026-04-10', amount: '30.00' },
    ])
  })

  it('cobra el período en curso el día en que se salda el capital y no genera más', () => {
    const result = schedule({
      capitalPayments: [{ amount: '1000.00', paidOn: '2026-02-20' }],
      today: '2026-02-20',
    })

    expect(result.installments).toMatchObject([
      { number: 1, dueDate: '2026-02-10', amount: '50.00' },
      { number: 2, dueDate: '2026-02-20', amount: '50.00' },
    ])
  })

  it('no cuenta como adeudada una cuota futura', () => {
    const result = schedule({ today: '2026-01-15' })

    expect(result.installments).toMatchObject([
      { number: 1, dueDate: '2026-02-10', amount: '50.00' },
    ])
    expect(result.interestOwed).toBe('0.00')
    expect(result.nextInstallment).toEqual({
      number: 1,
      dueDate: '2026-02-10',
      amount: '50.00',
    })
  })

  it('aplica los pagos de interés a las cuotas más antiguas', () => {
    const result = schedule({
      interestPayments: [{ amount: '50.00', paidOn: '2026-02-10' }],
    })

    expect(result.installments[0]).toMatchObject({ paid: true, paidAmount: '50.00' })
    expect(result.interestOwed).toBe('0.00')
    expect(result.nextInstallment).toEqual({
      number: 2,
      dueDate: '2026-03-10',
      amount: '50.00',
    })
  })

  it('aplica un pago que cubre varias cuotas en orden cronológico', () => {
    const result = schedule({
      today: '2026-03-10',
      interestPayments: [{ amount: '75.00', paidOn: '2026-03-10' }],
    })

    expect(result.installments.slice(0, 2)).toMatchObject([
      { number: 1, paid: true, paidAmount: '50.00' },
      { number: 2, paid: false, paidAmount: '25.00' },
    ])
    expect(result.interestOwed).toBe('25.00')
    expect(result.nextInstallment).toEqual({
      number: 2,
      dueDate: '2026-03-10',
      amount: '25.00',
    })
  })

  it('deja el interés en cero al pagar la cuota final tras saldar el capital', () => {
    const result = schedule({
      capitalPayments: [{ amount: '1000.00', paidOn: '2026-02-20' }],
      interestPayments: [
        { amount: '50.00', paidOn: '2026-02-10' },
        { amount: '50.00', paidOn: '2026-02-20' },
      ],
      today: '2026-02-20',
    })

    expect(result.installments).toHaveLength(2)
    expect(result.installments.every((installment) => installment.paid)).toBe(true)
    expect(result.interestOwed).toBe('0.00')
    expect(result.nextInstallment).toBeNull()
  })

  it('no produce cuotas ni interés en préstamos sin interés', () => {
    const result = schedule({
      scheme: 'none',
      interestRate: null,
    })

    expect(result).toEqual({
      installments: [],
      interestOwed: '0.00',
      nextInstallment: null,
    })
  })
})
