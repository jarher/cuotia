import { api } from '@/lib/axios'
import type {
  AddLoanInput,
  BorrowerProfile,
  BorrowerSummary,
  CreateBorrowerInput,
  PaymentResult,
  RegisterPaymentInput,
} from './types'

export async function fetchBorrowers(): Promise<BorrowerSummary[]> {
  const { data } = await api.get<{ borrowers: BorrowerSummary[] }>('/borrowers')
  return data.borrowers
}

export async function fetchBorrower(id: number): Promise<BorrowerProfile> {
  const { data } = await api.get<{ borrower: BorrowerProfile }>(`/borrowers/${id}`)
  return data.borrower
}

export async function createBorrower(input: CreateBorrowerInput): Promise<BorrowerSummary> {
  const { data } = await api.post<{ borrower: BorrowerSummary }>('/borrowers', input)
  return data.borrower
}

export async function addLoan(borrowerId: number, input: AddLoanInput): Promise<void> {
  await api.post(`/borrowers/${borrowerId}/loans`, input)
}

export async function registerCapitalPayment(
  loanId: number,
  input: RegisterPaymentInput,
): Promise<PaymentResult> {
  const { data } = await api.post<PaymentResult>(`/loans/${loanId}/payments`, input)
  return data
}
