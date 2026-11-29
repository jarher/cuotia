import { RefreshCw, UserPlus, Users } from 'lucide-react'
import { Link } from 'react-router'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { BorrowerStatusChip } from '@/features/borrowers/components/borrower-status-chip'
import { formatAmount, initials } from '@/features/borrowers/format'
import { useBorrowers } from '@/features/borrowers/hooks'
import type { BorrowerStatus, BorrowerSummary } from '@/features/borrowers/types'
import { cn } from '@/lib/utils'

const STATUS_ORDER: Record<BorrowerStatus, number> = {
  overdue: 0,
  due_today: 1,
  up_to_date: 2,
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
  const orderedBorrowers = [...borrowers].sort(
    (left, right) => STATUS_ORDER[left.status] - STATUS_ORDER[right.status],
  )

  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_20px_-2px_rgba(9,13,18,0.6)]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
        <div>
          <h2 className="font-heading text-lg font-semibold tracking-tight">Prestatarios</h2>
          <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
            {isPending ? 'Cargando…' : countLabel}
          </p>
        </div>
        <Button type="button" size="lg" onClick={onNewBorrower}>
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
            className="mt-4"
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
          <Button type="button" size="lg" className="mt-5" onClick={onNewBorrower}>
            <UserPlus />
            Nuevo prestatario
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {orderedBorrowers.map((borrower) => (
            <li
              key={borrower.id}
              className={cn(
                'flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6',
                borrower.status === 'overdue' && 'bg-destructive/5',
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
                  aria-hidden="true"
                >
                  {initials(borrower.name)}
                </div>
                <div className="min-w-0">
                  <Link
                    to={`/prestatario/${borrower.id}`}
                    className="truncate font-medium hover:underline"
                  >
                    {borrower.name}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">
                    {borrower.phone ?? 'Sin teléfono'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:justify-end">
                <div className="min-w-28 text-left sm:text-right">
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Capital vigente
                  </p>
                  <p className="font-heading text-lg font-semibold tabular-nums">
                    {formatAmount(borrower.activeCapital)}
                  </p>
                </div>
                <div className="min-w-28 text-left sm:text-right">
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Interés adeudado
                  </p>
                  <p className="font-heading text-lg font-semibold tabular-nums">
                    {formatAmount(borrower.interestOwed)}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="text-xs tracking-wide text-muted-foreground uppercase">
                    Préstamos
                  </p>
                  <p className="font-heading text-lg font-semibold tabular-nums">
                    {borrower.activeLoans}
                  </p>
                </div>
                <BorrowerStatusChip status={borrower.status} />
                <Button asChild variant="outline" size="sm">
                  <Link to={`/prestatario/${borrower.id}`}>Ver perfil</Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onAddLoan(borrower)}
                >
                  Agregar préstamo
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
