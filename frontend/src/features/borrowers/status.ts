import type { BorrowerStatus } from './types'

export type BorrowerDisplayStatus = 'active' | 'paid' | 'due_today' | 'overdue'

export function getBorrowerDisplayStatus(borrower: {
  status: BorrowerStatus
  activeCapital?: string | number
  interestOwed?: string | number
  activeLoans?: number
}): BorrowerDisplayStatus {
  if (borrower.status === 'overdue') return 'overdue'
  if (borrower.status === 'due_today') return 'due_today'

  const capital = Number(borrower.activeCapital ?? 0)
  const interest = Number(borrower.interestOwed ?? 0)
  const loans = Number(borrower.activeLoans ?? 0)

  const hasDebt = capital > 0 || interest > 0 || loans > 0
  return hasDebt ? 'active' : 'paid'
}
