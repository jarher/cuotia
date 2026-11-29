import { AlertTriangle, FileText, Percent, RefreshCw, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { formatAmount } from '@/features/borrowers/format'
import { cn } from '@/lib/utils'
import { useDashboard } from '../hooks'

function MetricCard({
  label,
  value,
  icon,
  alert = false,
}: {
  label: string
  value: string
  icon: ReactNode
  alert?: boolean
}) {
  return (
    <Card className={cn('p-5 sm:p-6', alert && 'border-destructive/30 bg-destructive/5')}>
      <p
        className={cn(
          'flex items-center gap-2 text-xs tracking-wide text-muted-foreground uppercase',
          alert && 'text-destructive',
        )}
      >
        {icon}
        {label}
      </p>
      <p
        className={cn(
          'font-heading mt-2 text-3xl font-semibold tabular-nums',
          alert && 'text-destructive',
        )}
      >
        {value}
      </p>
    </Card>
  )
}

export function PortfolioSummary() {
  const { data: dashboard, isPending, isError, refetch, isFetching } = useDashboard()

  return (
    <section className="mb-8" aria-label="Resumen de la cartera">
      {isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" role="status" aria-live="polite">
          <span className="sr-only">Cargando resumen…</span>
          {[0, 1, 2, 3].map((card) => (
            <div key={card} className="h-28 animate-pulse rounded-2xl bg-muted" />
          ))}
        </div>
      ) : isError ? (
        <div className="text-center">
          <Alert className="mx-auto max-w-md">No pudimos cargar el resumen de tu cartera.</Alert>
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
      ) : dashboard ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Capital prestado"
            value={formatAmount(dashboard.activeCapital)}
            icon={<Wallet className="size-4" />}
          />
          <MetricCard
            label="Interés total ganado"
            value={formatAmount(dashboard.interestEarned)}
            icon={<Percent className="size-4" />}
          />
          <MetricCard
            label="Préstamos activos"
            value={String(dashboard.activeLoans)}
            icon={<FileText className="size-4" />}
          />
          <MetricCard
            label="En mora"
            value={String(dashboard.overdueLoans)}
            icon={<AlertTriangle className="size-4" />}
            alert={dashboard.overdueLoans > 0}
          />
        </div>
      ) : null}
    </section>
  )
}
