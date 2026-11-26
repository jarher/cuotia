import { ArrowLeft, RefreshCw, Wallet } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { AppHeader } from '@/components/app-header'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { BorrowerStatusChip } from '@/features/borrowers/components/borrower-status-chip'
import { isNotFoundError } from '@/features/borrowers/errors'
import { formatAmount, formatDateOnly, initials } from '@/features/borrowers/format'
import { useBorrower } from '@/features/borrowers/hooks'
import type { LoanStatus } from '@/features/borrowers/types'

const LOAN_STATUS_LABELS: Record<LoanStatus, string> = {
  active: 'Activo',
  paid: 'Pagado',
}

function ProfileLoading() {
  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <span className="sr-only">Cargando perfil…</span>
      <div className="h-32 animate-pulse rounded-2xl bg-muted" />
      <div className="h-24 animate-pulse rounded-2xl bg-muted" />
      <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
        {[0, 1, 2].map((row) => (
          <div key={row} className="h-10 animate-pulse rounded bg-muted" />
        ))}
      </div>
    </div>
  )
}

function ProfileError({ onRetry, isFetching }: { onRetry: () => void; isFetching: boolean }) {
  return (
    <Card className="text-center">
      <Alert className="mx-auto max-w-md">No pudimos cargar el perfil del prestatario.</Alert>
      <Button
        type="button"
        variant="outline"
        className="mt-4"
        onClick={onRetry}
        disabled={isFetching}
      >
        <RefreshCw className={isFetching ? 'animate-spin' : ''} />
        Reintentar
      </Button>
    </Card>
  )
}

function NotFound() {
  return (
    <Card className="text-center">
      <h2 className="font-heading text-lg font-semibold">No encontramos este prestatario</h2>
      <p className="text-subtitle mt-1">Puede que ya no exista o que no te pertenezca.</p>
      <Button asChild variant="outline" className="mt-5">
        <Link to="/">
          <ArrowLeft />
          Volver al panel
        </Link>
      </Button>
    </Card>
  )
}

export function BorrowerProfilePage() {
  const { id } = useParams()
  const borrowerId = Number(id)
  const { data: borrower, isPending, isError, error, refetch, isFetching } = useBorrower(borrowerId)

  if (!Number.isInteger(borrowerId) || borrowerId <= 0) {
    return (
      <div className="min-h-svh bg-background">
        <AppHeader section="Prestatario" />
        <main className="mx-auto max-w-4xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
          <NotFound />
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-svh bg-background">
      <AppHeader section="Prestatario" />

      <main className="mx-auto max-w-4xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <Button asChild variant="ghost" size="sm" className="mb-6">
          <Link to="/">
            <ArrowLeft />
            Volver al panel
          </Link>
        </Button>

        {isPending ? (
          <ProfileLoading />
        ) : isError ? (
          isNotFoundError(error) ? (
            <NotFound />
          ) : (
            <ProfileError onRetry={() => refetch()} isFetching={isFetching} />
          )
        ) : (
          <div className="space-y-6">
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div
                    className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary"
                    aria-hidden="true"
                  >
                    {initials(borrower.name)}
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-heading truncate text-2xl font-semibold tracking-tight">
                      {borrower.name}
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {borrower.phone ?? 'Sin teléfono'}
                    </p>
                  </div>
                </div>
                <BorrowerStatusChip status={borrower.status} />
              </div>
            </Card>

            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="p-5 sm:p-6">
                <p className="flex items-center gap-2 text-xs tracking-wide text-muted-foreground uppercase">
                  <Wallet className="size-4" />
                  Capital vigente
                </p>
                <p className="font-heading mt-2 text-3xl font-semibold tabular-nums">
                  {formatAmount(borrower.activeCapital)}
                </p>
              </Card>
              <Card className="p-5 sm:p-6">
                <p className="text-xs tracking-wide text-muted-foreground uppercase">
                  Préstamos activos
                </p>
                <p className="font-heading mt-2 text-3xl font-semibold tabular-nums">
                  {borrower.activeLoans}
                </p>
              </Card>
            </div>

            <section className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:shadow-[0_4px_20px_-2px_rgba(9,13,18,0.6)]">
              <div className="border-b border-border px-5 py-4 sm:px-6">
                <h2 className="font-heading text-lg font-semibold tracking-tight">Préstamos</h2>
                <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                  {borrower.loans.length} {borrower.loans.length === 1 ? 'préstamo' : 'préstamos'}
                </p>
              </div>

              {borrower.loans.length === 0 ? (
                <div className="px-5 py-12 text-center sm:px-6">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <Wallet className="size-6" />
                  </div>
                  <h3 className="font-heading mt-4 text-lg font-semibold">
                    Este prestatario aún no tiene préstamos
                  </h3>
                  <p className="text-subtitle mx-auto mt-1 max-w-sm">
                    Puedes agregarle uno desde el panel principal.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-border">
                  {borrower.loans.map((loan) => (
                    <li
                      key={loan.id}
                      className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                    >
                      <div>
                        <p className="font-medium tabular-nums">
                          {formatDateOnly(loan.loanDate)}
                        </p>
                        <p className="mt-0.5 text-sm text-muted-foreground">Sin interés</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 sm:justify-end">
                        <div className="text-left sm:text-right">
                          <p className="text-xs tracking-wide text-muted-foreground uppercase">
                            Capital
                          </p>
                          <p className="font-heading font-semibold tabular-nums">
                            {formatAmount(loan.principal)}
                          </p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-xs tracking-wide text-muted-foreground uppercase">
                            Saldo
                          </p>
                          <p className="font-heading font-semibold tabular-nums">
                            {formatAmount(loan.balance)}
                          </p>
                        </div>
                        <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-1 text-xs font-medium">
                          {LOAN_STATUS_LABELS[loan.status]}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
