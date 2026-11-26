export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'

export type BorrowerSummary = {
  id: number
  name: string
  phone: string | null
  activeCapital: string
  interestOwed: string
  activeLoans: number
  status: BorrowerStatus
}

export type LoanInput = {
  principal: string
  loanDate: string
}

export type AddLoanInput = LoanInput

export type CreateBorrowerInput = {
  name: string
  phone?: string
  loan: LoanInput
}
