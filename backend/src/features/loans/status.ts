import { Decimal } from 'decimal.js'

export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'

export type CollectionStatus = BorrowerStatus | null

export type LoanForStatus = {
  status: 'active' | 'paid'
  dueDate: string | null
  balance: string | Decimal
}

export function collectionStatus(
  loan: LoanForStatus,
  today: string,
): CollectionStatus {
  if (loan.status === 'paid' || new Decimal(loan.balance).lte(0)) {
    return null
  }

  if (!loan.dueDate) {
    return 'up_to_date'
  }

  if (loan.dueDate < today) {
    return 'overdue'
  }

  if (loan.dueDate === today) {
    return 'due_today'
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
