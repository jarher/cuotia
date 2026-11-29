import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { fetchDashboard } from './api'

export const dashboardQueryKey = ['dashboard', 'alerts-v1'] as const

export function useDashboard() {
  return useQuery({
    queryKey: dashboardQueryKey,
    queryFn: fetchDashboard,
  })
}

function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function useDayChangeRefresh() {
  useEffect(() => {
    let currentDay = localDateKey(new Date())
    let timeoutId: number

    const refresh = () => {
      currentDay = localDateKey(new Date())
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKey })
    }

    const schedule = () => {
      window.clearTimeout(timeoutId)
      const now = new Date()
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)

      timeoutId = window.setTimeout(() => {
        refresh()
        schedule()
      }, tomorrow.getTime() - now.getTime() + 1000)
    }

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') {
        return
      }

      if (localDateKey(new Date()) !== currentDay) {
        refresh()
        schedule()
      }
    }

    schedule()
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearTimeout(timeoutId)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])
}
