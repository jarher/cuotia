import { Link } from 'react-router'
import { formatAmount, formatDateOnly } from '@/features/borrowers/format'
import type { DashboardAlert } from '@/features/dashboard/types'
import { cn } from '@/lib/utils'

type Props = {
  kind: 'today' | 'overdue'
  title: string
  alerts: DashboardAlert[]
}

export function NotificationList({ kind, title, alerts }: Props) {
  if (alerts.length === 0) {
    return null
  }

  return (
    <section>
      <h3
        className={cn(
          'text-xs font-semibold tracking-wide uppercase',
          kind === 'overdue' ? 'text-destructive' : 'text-warning',
        )}
      >
        {title} · {alerts.length}
      </h3>
      <ul className="mt-2 space-y-2">
        {alerts.map((alert) => (
          <li key={`${kind}:${alert.loanId}`}>
            <Link
              to={`/prestatario/${alert.borrowerId}`}
              className="block rounded-lg border border-border bg-background p-3 transition-colors hover:bg-muted"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{alert.borrowerName}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {formatDateOnly(alert.dueDate)}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                Capital {formatAmount(alert.capital)} + intereses {formatAmount(alert.interest)} ={' '}
                <span className="font-semibold text-foreground">{formatAmount(alert.total)}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
