import type { BorrowerStatus } from '@/features/borrowers/types'

const STATUS_LABELS: Record<BorrowerStatus, string> = {
  up_to_date: 'Al día',
  due_today: 'Cobro hoy',
  overdue: 'En mora',
}

export function BorrowerStatusChip({ status }: { status: BorrowerStatus }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}
