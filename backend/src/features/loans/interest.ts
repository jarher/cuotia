import { addMonths, format, parseISO } from 'date-fns'
import { Decimal } from 'decimal.js'

export type LoanScheme = 'simple' | 'none'

export type LoanPaymentRecord = {
  amount: string
  paidOn: string
}

export type InterestScheduleInput = {
  scheme: LoanScheme
  principal: string
  interestRate: string | null
  loanDate: string
  dueDate: string | null
  capitalPayments: LoanPaymentRecord[]
  interestPayments: LoanPaymentRecord[]
  today: string
}

export type Installment = {
  number: number
  periodStart: string
  dueDate: string
  amount: string
  paidAmount: string
  paid: boolean
}

export type NextInstallment = {
  number: number
  dueDate: string
  amount: string
}

export type InterestSchedule = {
  installments: Installment[]
  interestOwed: string
  nextInstallment: NextInstallment | null
}

export type InterestDueBreakdown = {
  overdueInterest: string
  dueTodayInterest: string
}

const EMPTY_SCHEDULE: InterestSchedule = {
  installments: [],
  interestOwed: '0.00',
  nextInstallment: null,
}

const MAX_PERIODS = 1200

function periodDate(loanDate: string, months: number): string {
  return format(addMonths(parseISO(loanDate), months), 'yyyy-MM-dd')
}

function paymentsInChronologicalOrder(payments: LoanPaymentRecord[]): LoanPaymentRecord[] {
  return [...payments].sort((left, right) => left.paidOn.localeCompare(right.paidOn))
}

function periodsThrough(loanDate: string, date: string): number {
  let periods = 0

  while (periods < MAX_PERIODS && periodDate(loanDate, periods + 1) <= date) {
    periods += 1
  }

  return periods
}

function periodContaining(loanDate: string, date: string): number {
  let period = 1

  while (period < MAX_PERIODS && periodDate(loanDate, period) < date) {
    period += 1
  }

  return period
}

function totalPaid(payments: LoanPaymentRecord[]): Decimal {
  return payments.reduce(
    (total, payment) => total.plus(payment.amount),
    new Decimal(0),
  )
}

export function interestDueBreakdown(
  installments: Installment[],
  today: string,
): InterestDueBreakdown {
  let overdueInterest = new Decimal(0)
  let dueTodayInterest = new Decimal(0)

  for (const installment of installments) {
    const pending = new Decimal(installment.amount).minus(installment.paidAmount)

    if (pending.lte(0)) {
      continue
    }

    if (installment.dueDate < today) {
      overdueInterest = overdueInterest.plus(pending)
    } else if (installment.dueDate === today) {
      dueTodayInterest = dueTodayInterest.plus(pending)
    }
  }

  return {
    overdueInterest: overdueInterest.toFixed(2),
    dueTodayInterest: dueTodayInterest.toFixed(2),
  }
}

export function interestSchedule(input: InterestScheduleInput): InterestSchedule {
  const {
    scheme,
    principal,
    interestRate,
    loanDate,
    dueDate,
    capitalPayments,
    interestPayments,
    today,
  } = input

  if (scheme !== 'simple' || !interestRate) {
    return EMPTY_SCHEDULE
  }

  const sortedCapitalPayments = paymentsInChronologicalOrder(capitalPayments)
  const capital = new Decimal(principal)
  let accumulatedCapital = new Decimal(0)
  let paidOffOn: string | null = null

  for (const payment of sortedCapitalPayments) {
    accumulatedCapital = accumulatedCapital.plus(payment.amount)

    if (!paidOffOn && accumulatedCapital.greaterThanOrEqualTo(capital)) {
      paidOffOn = payment.paidOn
    }
  }

  if (paidOffOn && paidOffOn <= loanDate) {
    return EMPTY_SCHEDULE
  }

  const balanceAt = (date: string): Decimal =>
    Decimal.max(
      sortedCapitalPayments
        .filter((payment) => payment.paidOn <= date)
        .reduce((balance, payment) => balance.minus(payment.amount), capital),
      0,
    )

  let lastPeriod = periodsThrough(loanDate, today)

  if (dueDate) {
    lastPeriod = Math.max(lastPeriod, periodContaining(loanDate, dueDate))
  }

  if (paidOffOn) {
    lastPeriod = periodContaining(loanDate, paidOffOn)
  } else if (!dueDate || dueDate < today) {
    lastPeriod += 1
  }

  lastPeriod = Math.min(lastPeriod, MAX_PERIODS)

  const payoffPeriod = paidOffOn ? periodContaining(loanDate, paidOffOn) : null
  const scheduledPeriod = dueDate ? periodContaining(loanDate, dueDate) : null
  const rate = new Decimal(interestRate)
  const zero = new Decimal(0)

  const installments: Installment[] = []

  for (let number = 1; number <= lastPeriod; number += 1) {
    const periodStart = periodDate(loanDate, number - 1)
    const balance = balanceAt(periodStart)

    if (balance.isZero()) {
      continue
    }

    let installmentDueDate = periodDate(loanDate, number)

    if (scheduledPeriod === number && dueDate) {
      installmentDueDate = dueDate
    }

    if (payoffPeriod === number && paidOffOn) {
      installmentDueDate = paidOffOn
    }

    const amount = balance
      .times(rate)
      .div(100)
      .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)

    installments.push({
      number,
      periodStart,
      dueDate: installmentDueDate,
      amount: amount.toFixed(2),
      paidAmount: zero.toFixed(2),
      paid: false,
    })
  }

  let interestPaymentPool = totalPaid(
    paymentsInChronologicalOrder(interestPayments),
  )

  for (const installment of installments) {
    const amount = new Decimal(installment.amount)
    const applied = Decimal.min(interestPaymentPool, amount)

    installment.paidAmount = applied.toFixed(2)
    installment.paid = applied.greaterThanOrEqualTo(amount)
    interestPaymentPool = interestPaymentPool.minus(applied)
  }

  const owed = installments
    .filter((installment) => installment.dueDate <= today)
    .reduce(
      (total, installment) =>
        total.plus(new Decimal(installment.amount).minus(installment.paidAmount)),
      new Decimal(0),
    )

  const next = installments.find((installment) => {
    const pending = new Decimal(installment.amount).minus(installment.paidAmount)

    return pending.greaterThan(0) && installment.dueDate >= today
  })

  return {
    installments,
    interestOwed: owed.toFixed(2),
    nextInstallment: next
      ? {
          number: next.number,
          dueDate: next.dueDate,
          amount: new Decimal(next.amount).minus(next.paidAmount).toFixed(2),
        }
      : null,
  }
}
