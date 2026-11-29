import { api } from '@/lib/axios'
import type { DashboardSummary } from './types'

export async function fetchDashboard(): Promise<DashboardSummary> {
  const { data } = await api.get<{ dashboard: DashboardSummary }>('/dashboard')
  return data.dashboard
}
