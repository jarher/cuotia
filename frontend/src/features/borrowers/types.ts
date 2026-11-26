export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'
export type LoanStatus = 'active' | 'paid'
export type CollectionStatus = BorrowerStatus | null

export type BorrowerSummary = {
  id: number
  name: string
  phone: string | null
  activeCapital: string
  interestOwed: string
  activeLoans: number
  status: BorrowerStatus
}

export type PaymentSummary = {
  id: number
  type: 'capital' | 'interest'
  amount: string
  paidOn: string
}

export type LoanSummary = {
  id: number
  principal: string
  balance: string
  loanDate: string
  dueDate: string | null
  collectionStatus: CollectionStatus
  scheme: 'simple' | 'none'
  status: LoanStatus
  paidAt: string | null
  payments: PaymentSummary[]
}

export type BorrowerProfile = BorrowerSummary & {
  loans: LoanSummary[]
}

export type RegisterPaymentInput = {
  type: 'capital'
  amount: string
  paidOn: string
}

export type PaymentResult = {
  payment: PaymentSummary
  loan: Pick<LoanSummary, 'id' | 'principal' | 'balance' | 'status' | 'paidAt'>
}

export type LoanInput = {
  principal: string
  loanDate: string
  dueDate?: string
}

export type AddLoanInput = LoanInput

export type CreateBorrowerInput = {
  name: string
  phone?: string
  loan: LoanInput
}
