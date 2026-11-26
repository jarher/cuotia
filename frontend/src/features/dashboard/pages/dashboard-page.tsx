import { useState } from 'react'
import { AppHeader } from '@/components/app-header'
import { authClient } from '@/lib/auth-client'
import type { BorrowerSummary } from '@/features/borrowers/types'
import { BorrowerFormDialog } from '../components/borrower-form-dialog'
import { BorrowersCard } from '../components/borrowers-card'
import { LoanFormDialog } from '../components/loan-form-dialog'

export function DashboardPage() {
  const { data: session } = authClient.useSession()
  const [newBorrowerOpen, setNewBorrowerOpen] = useState(false)
  const [loanBorrower, setLoanBorrower] = useState<BorrowerSummary | null>(null)
  const [loanDialogOpen, setLoanDialogOpen] = useState(false)

  const userName = session?.user.name || 'prestamista'

  const openLoanDialog = (borrower: BorrowerSummary) => {
    setLoanBorrower(borrower)
    setLoanDialogOpen(true)
  }

  return (
    <div className="min-h-svh bg-background">
      <AppHeader section="Panel" />

      <main className="mx-auto max-w-6xl px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <section className="mb-8">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-headline">Hola, {userName}</h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-success/30 bg-success/10 px-2.5 py-1 text-xs font-medium text-success">
              <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
              Al día
            </span>
          </div>
          <p className="text-subtitle mt-2">
            Bienvenido a tu espacio de control de préstamos.
          </p>
        </section>

        <BorrowersCard
          onNewBorrower={() => setNewBorrowerOpen(true)}
          onAddLoan={openLoanDialog}
        />
      </main>

      <BorrowerFormDialog open={newBorrowerOpen} onOpenChange={setNewBorrowerOpen} />
      <LoanFormDialog
        borrower={loanBorrower}
        open={loanDialogOpen}
        onOpenChange={setLoanDialogOpen}
      />
    </div>
  )
}
