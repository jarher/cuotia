import type { AxiosError } from 'axios'

type ApiErrorData = {
  message?: string
  error?: {
    message?: string
    issues?: Array<{ message?: string }>
  }
}

export function apiErrorMessage(error: unknown, fallback: string): string {
  const axiosError = error as AxiosError<ApiErrorData>
  const data = axiosError.response?.data
  const issue = data?.error?.issues?.find((item) => Boolean(item.message))?.message

  return issue ?? data?.message ?? data?.error?.message ?? fallback
}

export function isNotFoundError(error: unknown): boolean {
  const axiosError = error as AxiosError
  return axiosError.response?.status === 404
}
