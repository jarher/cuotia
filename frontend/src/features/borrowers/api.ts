import { api } from '@/lib/axios'
import type { AddLoanInput, BorrowerSummary, CreateBorrowerInput } from './types'

export async function fetchBorrowers(): Promise<BorrowerSummary[]> {
  const { data } = await api.get<{ borrowers: BorrowerSummary[] }>('/borrowers')
  return data.borrowers
}

export async function createBorrower(input: CreateBorrowerInput): Promise<BorrowerSummary> {
  const { data } = await api.post<{ borrower: BorrowerSummary }>('/borrowers', input)
  return data.borrower
}

export async function addLoan(borrowerId: number, input: AddLoanInput): Promise<void> {
  await api.post(`/borrowers/${borrowerId}/loans`, input)
}
