import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addLoan, createBorrower, fetchBorrowers } from './api'

export const borrowersQueryKey = ['borrowers'] as const

export function useBorrowers() {
  return useQuery({
    queryKey: borrowersQueryKey,
    queryFn: fetchBorrowers,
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
