import { Bell, Volume2, VolumeX } from 'lucide-react'
import { Popover } from 'radix-ui'
import { Button } from '@/components/ui/button'
import type { DashboardAlerts } from '@/features/dashboard/types'
import { NotificationList } from './notification-list'
import { useNotificationStore } from './notification-store'

export function NotificationBell({ alerts }: { alerts?: DashboardAlerts }) {
  const muted = useNotificationStore((state) => state.muted)
  const toggleMuted = useNotificationStore((state) => state.toggleMuted)
  const panelOpen = useNotificationStore((state) => state.panelOpen)
  const setPanelOpen = useNotificationStore((state) => state.setPanelOpen)

  const today = alerts?.today ?? []
  const overdue = alerts?.overdue ?? []
  const count = today.length + overdue.length

  return (
    <Popover.Root open={panelOpen} onOpenChange={setPanelOpen}>
      <Popover.Trigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="relative"
          aria-label={count > 0 ? `Alertas: ${count}` : 'Sin alertas'}
        >
          <Bell />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[0.625rem] font-bold text-destructive-foreground"
            >
              {count > 9 ? '9+' : count}
            </span>
          )}
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          className="z-50 w-[min(22rem,calc(100vw-2rem))] rounded-xl border border-border bg-card p-4 shadow-2xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-heading text-base font-semibold tracking-tight">
                Cobros y alertas
              </h2>
              <p className="text-subtitle mt-0.5">
                {count === 0
                  ? 'No tienes cobros ni moras pendientes.'
                  : `${count} ${count === 1 ? 'aviso pendiente' : 'avisos pendientes'}.`}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={toggleMuted}
              aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
              title={muted ? 'Activar sonido' : 'Silenciar sonido'}
            >
              {muted ? <VolumeX /> : <Volume2 />}
            </Button>
          </div>
          <div className="mt-4 max-h-[60vh] space-y-4 overflow-y-auto">
            <NotificationList kind="today" title="Cobros de hoy" alerts={today} />
            <NotificationList kind="overdue" title="En mora" alerts={overdue} />
          </div>
          <Popover.Close asChild>
            <Button type="button" variant="ghost" size="sm" className="mt-3 w-full">
              Cerrar
            </Button>
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
