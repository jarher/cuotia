export type DashboardAlert = {
  loanId: number
  borrowerId: number
  borrowerName: string
  dueDate: string
  capital: string
  interest: string
  total: string
}

export type DashboardAlerts = {
  today: DashboardAlert[]
  overdue: DashboardAlert[]
}

export type DashboardSummary = {
  activeCapital: string
  interestEarned: string
  activeLoans: number
  overdueLoans: number
  alerts: DashboardAlerts
}
