import { api } from '@/lib/axios'
import type {
  AddLoanInput,
  BorrowerProfile,
  BorrowerSummary,
  CreateBorrowerInput,
  PaymentResult,
  RegisterPaymentInput,
  UpdateBorrowerInput,
  UpdateLoanInput,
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

export async function updateBorrower(
  borrowerId: number,
  input: UpdateBorrowerInput,
): Promise<BorrowerSummary> {
  const { data } = await api.patch<{ borrower: BorrowerSummary }>(
    `/borrowers/${borrowerId}`,
    input,
  )
  return data.borrower
}

export async function addLoan(borrowerId: number, input: AddLoanInput): Promise<void> {
  await api.post(`/borrowers/${borrowerId}/loans`, input)
}

export async function updateLoan(loanId: number, input: UpdateLoanInput): Promise<void> {
  await api.patch(`/loans/${loanId}`, input)
}

export async function deleteLoan(loanId: number): Promise<void> {
  await api.delete(`/loans/${loanId}`)
}

export async function registerPayment(
  loanId: number,
  input: RegisterPaymentInput,
): Promise<PaymentResult> {
  const { data } = await api.post<PaymentResult>(`/loans/${loanId}/payments`, input)
  return data
}

export async function voidPayment(loanId: number, paymentId: number): Promise<PaymentResult> {
  const { data } = await api.delete<PaymentResult>(`/loans/${loanId}/payments/${paymentId}`)
  return data
}
