import { useEffect } from 'react'
import { useDashboard, useDayChangeRefresh } from '@/features/dashboard/hooks'
import type { DashboardAlerts } from '@/features/dashboard/types'
import { playAlert } from './audio'
import { NotificationBell } from './notification-bell'
import { NotificationPopup } from './notification-popup'
import { useNotificationStore } from './notification-store'

function alertKeys(alerts?: DashboardAlerts): string[] {
  if (!alerts) {
    return []
  }

  return [
    ...alerts.today.map((alert) => `today:${alert.loanId}`),
    ...alerts.overdue.map((alert) => `overdue:${alert.loanId}`),
  ]
}

export function NotificationCenter() {
  useDayChangeRefresh()
  const { data } = useDashboard()
  const alerts = data?.alerts

  useEffect(() => {
    if (!alerts) {
      return
    }

    const store = useNotificationStore.getState()
    const keys = alertKeys(alerts)
    const hasNewAlert = keys.some((key) => !store.announcedKeys.includes(key))

    store.setAnnouncedKeys(keys)
    store.markInitialized()

    if (keys.length > 0 && (!store.initialized || hasNewAlert)) {
      playAlert()
    }

    if (keys.length > 0 && !store.popupShown) {
      store.markPopupShown()
      store.setPopupOpen(true)
    }
  }, [alerts])

  return (
    <>
      <NotificationBell alerts={alerts} />
      <NotificationPopup alerts={alerts} />
    </>
  )
}
