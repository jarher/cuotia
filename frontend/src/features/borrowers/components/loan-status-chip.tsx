import type { CollectionStatus } from '@/features/borrowers/types'

type LoanChipStatus = Exclude<CollectionStatus, null> | 'paid'

const STATUS_LABELS: Record<LoanChipStatus, string> = {
  up_to_date: 'Al día',
  due_today: 'Cobro hoy',
  overdue: 'En mora',
  paid: 'Pagado',
}

const STATUS_STYLES: Record<LoanChipStatus, string> = {
  up_to_date: 'border-success/30 bg-success/10 text-success',
  due_today: 'border-warning/30 bg-warning/10 text-warning',
  overdue: 'border-destructive/30 bg-destructive/10 text-destructive',
  paid: 'border-border bg-muted text-muted-foreground',
}

export function LoanStatusChip({ status }: { status: CollectionStatus }) {
  const key: LoanChipStatus = status ?? 'paid'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[key]}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABELS[key]}
    </span>
  )
}
