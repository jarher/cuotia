import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { dashboardQueryKey } from '../dashboard/hooks'
import {
  addLoan,
  createBorrower,
  deleteLoan,
  fetchBorrower,
  fetchBorrowers,
  registerPayment,
  updateBorrower,
  updateLoan,
  voidPayment,
} from './api'

export const borrowersQueryKey = ['borrowers'] as const

export function borrowerQueryKey(id: number) {
  return ['borrowers', id] as const
}

function invalidatePortfolio(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: borrowersQueryKey }),
    queryClient.invalidateQueries({ queryKey: dashboardQueryKey }),
  ])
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
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}

export function useUpdateBorrower() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      borrowerId,
      input,
    }: {
      borrowerId: number
      input: Parameters<typeof updateBorrower>[1]
    }) => updateBorrower(borrowerId, input),
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}

export function useAddLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ borrowerId, input }: { borrowerId: number; input: Parameters<typeof addLoan>[1] }) =>
      addLoan(borrowerId, input),
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}

export function useUpdateLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ loanId, input }: { loanId: number; input: Parameters<typeof updateLoan>[1] }) =>
      updateLoan(loanId, input),
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}

export function useDeleteLoan() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (loanId: number) => deleteLoan(loanId),
    onSuccess: () => invalidatePortfolio(queryClient),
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
      input: Parameters<typeof registerPayment>[1]
    }) => registerPayment(loanId, input),
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}

export function useVoidPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      loanId,
      paymentId,
    }: {
      loanId: number
      paymentId: number
    }) => voidPayment(loanId, paymentId),
    onSuccess: () => invalidatePortfolio(queryClient),
  })
}
