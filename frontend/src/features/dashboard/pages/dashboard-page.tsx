import { useNavigate } from 'react-router'
import { useState } from 'react'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { authClient } from '@/lib/auth-client'
import type { BorrowerSummary } from '@/features/borrowers/types'
import { BorrowerFormDialog } from '../components/borrower-form-dialog'
import { BorrowersCard } from '../components/borrowers-card'
import { LoanFormDialog } from '../components/loan-form-dialog'

export function DashboardPage() {
  const navigate = useNavigate()
  const { data: session } = authClient.useSession()
  const [newBorrowerOpen, setNewBorrowerOpen] = useState(false)
  const [loanBorrower, setLoanBorrower] = useState<BorrowerSummary | null>(null)
  const [loanDialogOpen, setLoanDialogOpen] = useState(false)

  const userName = session?.user.name || 'prestamista'

  const signOut = async () => {
    await authClient.signOut()
    navigate('/ingreso', { replace: true })
  }

  const openLoanDialog = (borrower: BorrowerSummary) => {
    setLoanBorrower(borrower)
    setLoanDialogOpen(true)
  }

  return (
    <div className="min-h-svh bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-primary font-heading text-sm font-bold text-primary-foreground">
              C
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-heading text-lg font-semibold tracking-tight">Cuotia</span>
              <span className="hidden text-sm text-muted-foreground sm:inline">· Panel</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <span className="hidden max-w-36 truncate text-sm text-muted-foreground md:inline">
              {userName}
            </span>
            <Button type="button" variant="outline" size="sm" onClick={signOut}>
              Salir
            </Button>
          </div>
        </div>
      </header>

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
