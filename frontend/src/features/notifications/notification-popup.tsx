import { X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import type { DashboardAlerts } from '@/features/dashboard/types'
import { NotificationList } from './notification-list'
import { useNotificationStore } from './notification-store'

export function NotificationPopup({ alerts }: { alerts?: DashboardAlerts }) {
  const open = useNotificationStore((state) => state.popupOpen)
  const setOpen = useNotificationStore((state) => state.setPopupOpen)

  const today = alerts?.today ?? []
  const overdue = alerts?.overdue ?? []
  const count = today.length + overdue.length

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-heading text-xl font-semibold tracking-tight">
                Cobros pendientes
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                {count} {count === 1 ? 'aviso requiere' : 'avisos requieren'} tu atención.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Cerrar"
                className="-mt-1 -mr-1 text-muted-foreground"
              >
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <div className="mt-5 space-y-4">
            <NotificationList kind="today" title="Cobros de hoy" alerts={today} />
            <NotificationList kind="overdue" title="En mora" alerts={overdue} />
          </div>

          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild>
              <Button type="button" variant="outline">
                Entendido
              </Button>
            </Dialog.Close>
            <Button asChild onClick={() => setOpen(false)}>
              <Link to="/">Ir al panel</Link>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
