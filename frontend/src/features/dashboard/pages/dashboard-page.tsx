import { useState } from 'react'
import { AppHeader } from '@/components/app-header'
import { authClient } from '@/lib/auth-client'
import type { BorrowerSummary } from '@/features/borrowers/types'
import { BorrowerFormDialog } from '../components/borrower-form-dialog'
import { BorrowersCard } from '../components/borrowers-card'
import { LoanFormDialog } from '../components/loan-form-dialog'
import { PortfolioSummary } from '../components/portfolio-summary'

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
          <h1 className="text-headline">Hola, {userName}</h1>
          <p className="text-subtitle mt-2">
            Bienvenido a tu espacio de control de préstamos.
          </p>
        </section>

        <PortfolioSummary />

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
