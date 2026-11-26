import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  addLoan,
  createBorrower,
  fetchBorrower,
  fetchBorrowers,
  registerCapitalPayment,
} from './api'

export const borrowersQueryKey = ['borrowers'] as const

export function borrowerQueryKey(id: number) {
  return ['borrowers', id] as const
}

export function useBorrowers() {
  return useQuery({
    queryKey: borrowersQueryKey,
    queryFn: fetchBorrowers,
  })
}

export function useBorrower(id: number) {
  return useQuery({
    queryKey: borrowerQueryKey(id),
    queryFn: () => fetchBorrower(id),
    enabled: Number.isInteger(id) && id > 0,
  })
}

export function useCreateBorrower() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createBorrower,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: borrowersQueryKey }),
  })
}

export function useAddLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ borrowerId, input }: { borrowerId: number; input: Parameters<typeof addLoan>[1] }) =>
      addLoan(borrowerId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: borrowersQueryKey }),
  })
}

export function useRegisterPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      loanId,
      input,
    }: {
      loanId: number
      input: Parameters<typeof registerCapitalPayment>[1]
    }) => registerCapitalPayment(loanId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: borrowersQueryKey }),
  })
}
