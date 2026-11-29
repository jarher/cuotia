export type BorrowerStatus = 'up_to_date' | 'due_today' | 'overdue'
export type LoanStatus = 'active' | 'paid'
export type LoanScheme = 'simple' | 'none'
export type CollectionStatus = BorrowerStatus | null

export type BorrowerSummary = {
  id: number
  name: string
  phone: string | null
  activeCapital: string
  interestOwed: string
  interestPaid: string
  activeLoans: number
  status: BorrowerStatus
}

export type PaymentSummary = {
  id: number
  type: 'capital' | 'interest'
  amount: string
  paidOn: string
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

export type CollectionDue = {
  date: string
  capital: string
  interest: string
  total: string
}

export type OverdueAmounts = {
  capital: string
  interest: string
  total: string
}

export type LoanSummary = {
  id: number
  principal: string
  balance: string
  loanDate: string
  dueDate: string | null
  collectionStatus: CollectionStatus
  scheme: LoanScheme
  interestRate: string | null
  interestOwed: string
  interestPaid: string
  nextInstallment: NextInstallment | null
  installments: Installment[]
  collectionDue: CollectionDue | null
  overdueAmounts: OverdueAmounts | null
  status: LoanStatus
  paidAt: string | null
  payments: PaymentSummary[]
}

export type BorrowerProfile = BorrowerSummary & {
  loans: LoanSummary[]
}

export type PaymentType = 'capital' | 'interest'

export type RegisterPaymentInput = {
  type: PaymentType
  amount: string
  paidOn: string
}

export type PaymentResult = {
  payment: PaymentSummary
  loan: Pick<
    LoanSummary,
    'id' | 'principal' | 'balance' | 'interestOwed' | 'status' | 'paidAt'
  >
}

export type LoanInput = {
  scheme: LoanScheme
  interestRate?: string
  principal: string
  loanDate: string
  dueDate?: string
}

export type AddLoanInput = LoanInput
export type UpdateLoanInput = LoanInput

export type CreateBorrowerInput = {
  name: string
  phone?: string
  loan: LoanInput
}

export type UpdateBorrowerInput = {
  name: string
  phone: string | null
}
