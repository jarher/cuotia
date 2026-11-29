import { Decimal } from 'decimal.js'

export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'

export type CollectionStatus = BorrowerStatus | null

export type LoanForStatus = {
  status: 'active' | 'paid'
  dueDate: string | null
  balance: string | Decimal
  overdueInterest?: string | Decimal
  dueTodayInterest?: string | Decimal
}

export function collectionStatus(
  loan: LoanForStatus,
  today: string,
): CollectionStatus {
  if (loan.status === 'paid') {
    return null
  }

  const balance = new Decimal(loan.balance)
  const overdueInterest = new Decimal(loan.overdueInterest ?? 0)
  const dueTodayInterest = new Decimal(loan.dueTodayInterest ?? 0)

  const interestOverdue = overdueInterest.gt(0)
  const interestDueToday = dueTodayInterest.gt(0)
  const capitalOverdue = Boolean(loan.dueDate && loan.dueDate < today && balance.gt(0))
  const capitalDueToday = loan.dueDate === today && balance.gt(0)

  if (interestOverdue || capitalOverdue) {
    return 'overdue'
  }

  if (interestDueToday || capitalDueToday) {
    return 'due_today'
  }

  if (balance.lte(0)) {
    return null
  }

  return 'up_to_date'
}

export function borrowerStatus(loans: LoanForStatus[], today: string): BorrowerStatus {
  const statuses = loans
    .map((loan) => collectionStatus(loan, today))
    .filter((status): status is BorrowerStatus => status !== null)

  if (statuses.includes('overdue')) {
    return 'overdue'
  }

  if (statuses.includes('due_today')) {
    return 'due_today'
  }

  return 'up_to_date'
}
