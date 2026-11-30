import { RefreshCw, UserPlus, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { BorrowerStatusChip } from '@/features/borrowers/components/borrower-status-chip'
import {
  getBorrowerDisplayStatus,
  type BorrowerDisplayStatus,
} from '@/features/borrowers/status'
import { formatAmount, initials } from '@/features/borrowers/format'
import { useBorrowers } from '@/features/borrowers/hooks'
import type { BorrowerSummary } from '@/features/borrowers/types'
import { cn } from '@/lib/utils'

const STATUS_ORDER: Record<BorrowerDisplayStatus, number> = {
  overdue: 0,
  due_today: 1,
  active: 2,
  paid: 3,
}

function LoadingRows() {
  return (
    <div className="space-y-4 px-5 py-6 sm:px-6" role="status" aria-live="polite">
      <span className="sr-only">Cargando prestatarios…</span>
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex animate-pulse items-center gap-3">
          <div className="size-10 rounded-full bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-36 rounded bg-muted" />
            <div className="h-3 w-24 rounded bg-muted" />
          </div>
          <div className="h-5 w-20 rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}

type Props = {
  onNewBorrower: () => void
  onAddLoan: (borrower: BorrowerSummary) => void
}

export function BorrowersCard({ onNewBorrower, onAddLoan }: Props) {
  const { data: borrowers = [], isPending, isError, refetch, isFetching } = useBorrowers()
  const countLabel = `${borrowers.length} ${borrowers.length === 1 ? 'prestatario' : 'prestatarios'}`
  const orderedBorrowers = [...borrowers].sort((left, right) => {
    const leftStatus = getBorrowerDisplayStatus(left)
    const rightStatus = getBorrowerDisplayStatus(right)
    return STATUS_ORDER[leftStatus] - STATUS_ORDER[rightStatus]
  })

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_20px_-2px_rgba(9,13,18,0.6)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-heading text-lg font-semibold tracking-tight">Prestatarios</h2>
          <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
            {isPending ? 'Cargando…' : countLabel}
          </p>
        </div>
        <Button
          type="button"
          size="lg"
          onClick={onNewBorrower}
          className="w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] shadow-sm hover:shadow"
        >
          <UserPlus />
          Nuevo prestatario
        </Button>
      </div>

      {isPending ? (
        <LoadingRows />
      ) : isError ? (
        <div className="px-5 py-12 text-center sm:px-6">
          <Alert className="mx-auto max-w-md">
            No pudimos cargar tus prestatarios.
          </Alert>
          <Button
            type="button"
            variant="outline"
            className="mt-4 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={isFetching ? 'animate-spin' : ''} />
            Reintentar
          </Button>
        </div>
      ) : borrowers.length === 0 ? (
        <div className="px-5 py-14 text-center sm:px-6">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Users className="size-6" />
          </div>
          <h3 className="font-heading mt-4 text-lg font-semibold">Aún no tienes prestatarios</h3>
          <p className="text-subtitle mx-auto mt-1 max-w-sm">
            Registra el primero para empezar a controlar tu cartera.
          </p>
          <Button
            type="button"
            size="lg"
            className="mt-5 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] shadow-sm hover:shadow"
            onClick={onNewBorrower}
          >
            <UserPlus />
            Nuevo prestatario
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {orderedBorrowers.map((borrower) => {
            const isOverdue = borrower.status === 'overdue'

            return (
              <li
                key={borrower.id}
                className={cn(
                  'group flex flex-col gap-3.5 px-5 py-4 transition-colors sm:px-6',
                  isOverdue
                    ? 'bg-destructive/[0.03] hover:bg-destructive/[0.06]'
                    : 'hover:bg-muted/30',
                )}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                  {/* Datos del prestatario + chip en móvil */}
                  <div className="flex min-w-[200px] flex-1 items-center justify-between gap-3 sm:justify-start">
                    <div className="flex min-w-0 items-center gap-3">
                      <div
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary ring-1 ring-primary/20"
                        aria-hidden="true"
                      >
                        {initials(borrower.name)}
                      </div>
                      <div className="min-w-0">
                        <Link
                          to={`/prestatario/${borrower.id}`}
                          className="block truncate font-heading font-medium text-foreground transition-colors hover:text-primary hover:underline"
                        >
                          {borrower.name}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">
                          {borrower.phone ?? 'Sin teléfono'}
                        </p>
                      </div>
                    </div>

                    <div className="sm:hidden">
                      <BorrowerStatusChip borrower={borrower} />
                    </div>
                  </div>

                  {/* Contenedores de métricas financieras con ancho equilibrado por defecto */}
                  <div className="grid grid-cols-1 min-[426px]:grid-cols-3 gap-2 rounded-lg bg-muted/40 p-2.5 sm:flex sm:items-center sm:gap-4 sm:bg-transparent sm:p-0 md:gap-6 lg:gap-8 sm:justify-end">
                    <div className="flex items-center justify-between border-b border-border/30 pb-1.5 min-[426px]:block min-[426px]:border-b-0 min-[426px]:pb-0 min-[426px]:text-center min-w-[110px] lg:min-w-[125px] sm:text-right">
                      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                        Capital vigente
                      </p>
                      <p className="font-heading text-sm font-semibold tabular-nums text-foreground sm:text-base lg:text-lg">
                        {formatAmount(borrower.activeCapital)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-b border-border/30 pb-1.5 min-[426px]:block min-[426px]:border-b-0 min-[426px]:pb-0 min-[426px]:text-center min-w-[110px] lg:min-w-[125px] sm:text-right">
                      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                        Interés adeudado
                      </p>
                      <p className="font-heading text-sm font-semibold tabular-nums text-foreground sm:text-base lg:text-lg">
                        {formatAmount(borrower.interestOwed)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between min-[426px]:block min-[426px]:text-center min-w-[70px] lg:min-w-[80px] sm:text-right">
                      <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                        Préstamos
                      </p>
                      <p className="font-heading text-sm font-semibold tabular-nums text-foreground sm:text-base lg:text-lg">
                        {borrower.activeLoans}
                      </p>
                    </div>

                    {/* Chip de estado en tablet y desktop con ancho reservado */}
                    <div className="hidden min-w-[95px] items-center justify-center sm:flex">
                      <BorrowerStatusChip borrower={borrower} />
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex flex-col min-[321px]:flex-row items-stretch min-[321px]:items-center gap-2 pt-1 sm:pt-0 w-full sm:w-auto">
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="w-full min-[321px]:flex-1 sm:flex-initial cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-0 active:scale-[0.98]"
                    >
                      <Link to={`/prestatario/${borrower.id}`}>Ver perfil</Link>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => onAddLoan(borrower)}
                      className="w-full min-[321px]:flex-1 sm:flex-initial cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-0 active:scale-[0.98]"
                    >
                      Agregar préstamo
                    </Button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
