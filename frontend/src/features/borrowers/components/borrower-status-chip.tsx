import { cn } from '@/lib/utils'
import {
  getBorrowerDisplayStatus,
  type BorrowerDisplayStatus,
} from '../status'
import type { BorrowerStatus } from '../types'

const STATUS_LABELS: Record<BorrowerDisplayStatus, string> = {
  active: 'Activo',
  paid: 'Pagado',
  due_today: 'Cobro hoy',
  overdue: 'En mora',
}

const STATUS_STYLES: Record<BorrowerDisplayStatus, string> = {
  active:
    'border-primary/30 bg-primary/10 text-primary dark:border-primary/40 dark:bg-primary/15 dark:text-primary',
  paid:
    'border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-400',
  due_today:
    'border-warning/30 bg-warning/10 text-warning dark:border-warning/40 dark:bg-warning/15',
  overdue:
    'border-destructive/30 bg-destructive/10 text-destructive dark:border-destructive/40 dark:bg-destructive/15',
}

type Props = {
  status?: BorrowerDisplayStatus | BorrowerStatus
  borrower?: {
    status: BorrowerStatus
    activeCapital?: string | number
    interestOwed?: string | number
    activeLoans?: number
  }
  className?: string
}

export function BorrowerStatusChip({ status, borrower, className }: Props) {
  let resolvedStatus: BorrowerDisplayStatus = 'active'

  if (borrower) {
    resolvedStatus = getBorrowerDisplayStatus(borrower)
  } else if (status) {
    if (status === 'up_to_date') {
      resolvedStatus = 'active'
    } else {
      resolvedStatus = status as BorrowerDisplayStatus
    }
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium border-success/30 bg-success/10 text-success',
        STATUS_STYLES[resolvedStatus],
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden="true" />
      {STATUS_LABELS[resolvedStatus]}
    </span>
  )
}
