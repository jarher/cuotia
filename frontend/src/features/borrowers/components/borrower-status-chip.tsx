import type { BorrowerStatus } from '@/features/borrowers/types'

const STATUS_LABELS: Record<BorrowerStatus, string> = {
  up_to_date: 'Al día',
  due_today: 'Cobro hoy',
  overdue: 'En mora',
}

const STATUS_STYLES: Record<BorrowerStatus, string> = {
  up_to_date: 'border-success/30 bg-success/10 text-success',
  due_today: 'border-warning/30 bg-warning/10 text-warning',
  overdue: 'border-destructive/30 bg-destructive/10 text-destructive',
}

export function BorrowerStatusChip({ status }: { status: BorrowerStatus }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}
