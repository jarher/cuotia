export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'
export type LoanStatus = 'active' | 'paid'

export type BorrowerSummary = {
  id: number
  name: string
  phone: string | null
  activeCapital: string
  interestOwed: string
  activeLoans: number
  status: BorrowerStatus
}

export type LoanSummary = {
  id: number
  principal: string
  balance: string
  loanDate: string
  scheme: 'simple' | 'none'
  status: LoanStatus
}

export type BorrowerProfile = BorrowerSummary & {
  loans: LoanSummary[]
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
