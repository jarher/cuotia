import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  Check,
  Pencil,
  Percent,
  RefreshCw,
  Trash2,
  Undo2,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { AppHeader } from '@/components/app-header'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { BorrowerStatusChip } from '@/features/borrowers/components/borrower-status-chip'
import { ConfirmDialog } from '@/features/borrowers/components/confirm-dialog'
import { EditBorrowerFormDialog } from '@/features/borrowers/components/edit-borrower-form-dialog'
import { LoanStatusChip } from '@/features/borrowers/components/loan-status-chip'
import { PaymentFormDialog } from '@/features/borrowers/components/payment-form-dialog'
import { LoanFormDialog } from '@/features/dashboard/components/loan-form-dialog'
import { isNotFoundError } from '@/features/borrowers/errors'
import { formatAmount, formatDateOnly, formatRate, initials } from '@/features/borrowers/format'
import { useBorrower, useDeleteLoan, useVoidPayment } from '@/features/borrowers/hooks'
import type { LoanSummary, PaymentSummary } from '@/features/borrowers/types'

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
        className="mt-4 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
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
      <Button asChild variant="outline" className="mt-5 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]">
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
  const { mutateAsync: deleteLoan } = useDeleteLoan()
  const { mutateAsync: voidPayment } = useVoidPayment()
  const [paymentLoan, setPaymentLoan] = useState<LoanSummary | null>(null)
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [editBorrowerOpen, setEditBorrowerOpen] = useState(false)
  const [editingLoan, setEditingLoan] = useState<LoanSummary | null>(null)
  const [deletingLoan, setDeletingLoan] = useState<LoanSummary | null>(null)
  const [voidingPayment, setVoidingPayment] = useState<{
    loanId: number
    payment: PaymentSummary
  } | null>(null)

  const openPaymentDialog = (loan: LoanSummary) => {
    setPaymentLoan(loan)
    setPaymentDialogOpen(true)
  }

  const handleDeleteLoan = async () => {
    if (!deletingLoan) {
      return
    }

    await deleteLoan(deletingLoan.id)
    setDeletingLoan(null)
  }

  const handleVoidPayment = async () => {
    if (!voidingPayment) {
      return
    }

    await voidPayment({
      loanId: voidingPayment.loanId,
      paymentId: voidingPayment.payment.id,
    })
    setVoidingPayment(null)
  }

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
        <Button asChild variant="ghost" size="sm" className="mb-6 w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] justify-start min-[321px]:justify-center">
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
            <Card className="p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3.5">
                  <div
                    className="flex size-12 sm:size-14 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base sm:text-lg font-semibold text-primary ring-1 ring-primary/20"
                    aria-hidden="true"
                  >
                    {initials(borrower.name)}
                  </div>
                  <div className="min-w-0">
                    <h1 className="font-heading truncate text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
                      {borrower.name}
                    </h1>
                    <p className="mt-0.5 text-xs sm:text-sm text-muted-foreground">
                      {borrower.phone ?? 'Sin teléfono'}
                    </p>
                    <BorrowerStatusChip borrower={borrower} />
                  </div>
                </div>
                <div className="flex flex-col min-[321px]:flex-row items-stretch min-[321px]:items-center justify-between sm:justify-end gap-2.5 pt-2 sm:pt-0 border-t border-border/30 sm:border-t-0 w-full sm:w-auto">

                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-0 active:scale-[0.98]"
                    onClick={() => setEditBorrowerOpen(true)}
                  >
                    <Pencil className="size-3.5" />
                    Editar
                  </Button>
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <Card className="p-4 sm:p-5 transition-colors hover:border-primary/30">
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Wallet className="size-3.5 text-primary" />
                  Capital vigente
                </p>
                <p className="font-heading mt-2 text-xl sm:text-2xl lg:text-3xl font-semibold tabular-nums text-foreground">
                  {formatAmount(borrower.activeCapital)}
                </p>
              </Card>
              <Card className="p-4 sm:p-5 transition-colors hover:border-primary/30">
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Wallet className="size-3.5 text-primary" />
                  Préstamos activos
                </p>
                <p className="font-heading mt-2 text-xl sm:text-2xl lg:text-3xl font-semibold tabular-nums text-foreground">
                  {borrower.activeLoans}
                </p>
              </Card>
              <Card className="p-4 sm:p-5 transition-colors hover:border-primary/30">
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Percent className="size-3.5 text-warning" />
                  Interés adeudado
                </p>
                <p className="font-heading mt-2 text-xl sm:text-2xl lg:text-3xl font-semibold tabular-nums text-foreground">
                  {formatAmount(borrower.interestOwed)}
                </p>
              </Card>
              <Card className="p-4 sm:p-5 transition-colors hover:border-primary/30">
                <p className="flex items-center gap-1.5 text-[11px] sm:text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  <Check className="size-3.5 text-success" />
                  Intereses pagados
                </p>
                <p className="font-heading mt-2 text-xl sm:text-2xl lg:text-3xl font-semibold tabular-nums text-foreground">
                  {formatAmount(borrower.interestPaid)}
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
                    <li key={loan.id} className="p-5 sm:p-6 transition-colors hover:bg-muted/10">
                      {/* Cabecera del préstamo */}
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-border/40">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-heading text-base font-semibold tabular-nums text-foreground">
                              Préstamo del {formatDateOnly(loan.loanDate)}
                            </span>
                            <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              {loan.scheme === 'simple' && loan.interestRate
                                ? `Interés simple ${formatRate(loan.interestRate)} mensual`
                                : 'Sin interés'}
                            </span>
                          </div>
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <CalendarDays className="size-3.5" />
                            {loan.status === 'paid' && loan.paidAt
                              ? `Liquidado el ${formatDateOnly(loan.paidAt)}`
                              : loan.dueDate
                                ? `Vence el ${formatDateOnly(loan.dueDate)}`
                                : 'Sin fecha de vencimiento'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <LoanStatusChip status={loan.collectionStatus} />
                        </div>
                      </div>

                      {/* Contenedores de métricas financieras: Capital, Saldo, Interés y Próxima cuota */}
                      <div className="mt-3.5 grid grid-cols-1 min-[426px]:grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-lg bg-muted/40 p-3 border border-border/40">
                        {/* Capital */}
                        <div className="flex items-center justify-between border-b border-border/30 pb-1.5 min-[426px]:block min-[426px]:border-b-0 min-[426px]:pb-0 min-[426px]:text-left sm:text-right">
                          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            Capital
                          </p>
                          <p className="font-heading text-sm sm:text-base font-semibold tabular-nums text-foreground mt-0.5">
                            {formatAmount(loan.principal)}
                          </p>
                        </div>

                        {/* Saldo */}
                        <div className="flex items-center justify-between border-b border-border/30 pb-1.5 min-[426px]:block min-[426px]:border-b-0 min-[426px]:pb-0 min-[426px]:text-left sm:text-right">
                          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                            Saldo
                          </p>
                          <p className="font-heading text-sm sm:text-base font-semibold tabular-nums text-foreground mt-0.5">
                            {formatAmount(loan.balance)}
                          </p>
                        </div>

                        {/* Interés adeudado */}
                        {loan.scheme === 'simple' ? (
                          <div className="flex items-center justify-between border-b border-border/30 pb-1.5 min-[426px]:block min-[426px]:border-b-0 min-[426px]:pb-0 min-[426px]:text-left sm:text-right">
                            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                              Interés adeudado
                            </p>
                            <p className="font-heading text-sm sm:text-base font-semibold tabular-nums text-foreground mt-0.5">
                              {formatAmount(loan.interestOwed)}
                            </p>
                          </div>
                        ) : (
                          <div className="hidden sm:block" />
                        )}

                        {/* Próxima cuota */}
                        {loan.scheme === 'simple' ? (
                          <div className="flex items-center justify-between min-[426px]:block min-[426px]:text-left sm:text-right">
                            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                              Próxima cuota
                            </p>
                            {loan.nextInstallment ? (
                              <p className="font-heading text-xs sm:text-sm font-semibold tabular-nums text-foreground mt-0.5">
                                {formatDateOnly(loan.nextInstallment.dueDate)} ·{' '}
                                {formatAmount(loan.nextInstallment.amount)}
                              </p>
                            ) : (
                              <p className="font-heading text-sm font-semibold text-muted-foreground mt-0.5">
                                —
                              </p>
                            )}
                          </div>
                        ) : null}
                      </div>

                      {/* Alertas contextuales */}
                      {loan.overdueAmounts ? (
                        <div className="mt-3.5 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs sm:text-sm text-destructive">
                          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-destructive" />
                          <p>
                            En mora: capital{' '}
                            <span className="font-semibold tabular-nums">
                              {formatAmount(loan.overdueAmounts.capital)}
                            </span>{' '}
                            + intereses{' '}
                            <span className="font-semibold tabular-nums">
                              {formatAmount(loan.overdueAmounts.interest)}
                            </span>{' '}
                            ={' '}
                            <span className="font-bold tabular-nums">
                              {formatAmount(loan.overdueAmounts.total)}
                            </span>
                          </p>
                        </div>
                      ) : (
                        loan.collectionDue && (
                          <div className="mt-3.5 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs sm:text-sm text-warning-foreground dark:text-warning">
                            <CalendarDays className="mt-0.5 size-4 shrink-0 text-warning" />
                            <p>
                              Cobro del {formatDateOnly(loan.collectionDue.date)}: capital{' '}
                              <span className="font-semibold tabular-nums">
                                {formatAmount(loan.collectionDue.capital)}
                              </span>{' '}
                              + intereses{' '}
                              <span className="font-semibold tabular-nums">
                                {formatAmount(loan.collectionDue.interest)}
                              </span>{' '}
                              ={' '}
                              <span className="font-bold tabular-nums">
                                {formatAmount(loan.collectionDue.total)}
                              </span>
                            </p>
                          </div>
                        )
                      )}

                      {/* Barra de acciones para el préstamo */}
                      <div className="mt-3.5 flex flex-col min-[321px]:flex-row flex-wrap items-stretch min-[321px]:items-center justify-end gap-2 pt-2 border-t border-border/30 w-full">
                        {loan.status === 'active' &&
                          (Number(loan.balance) > 0 || Number(loan.interestOwed) > 0) && (
                            <Button
                              type="button"
                              size="sm"
                              className="w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] shadow-sm"
                              onClick={() => openPaymentDialog(loan)}
                            >
                              Registrar pago
                            </Button>
                          )}
                        {loan.payments.length === 0 && (
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary active:translate-y-0 active:scale-[0.98]"
                              onClick={() => setEditingLoan(loan)}
                            >
                              <Pencil className="size-3.5" />
                              Editar
                            </Button>
                            {loan.status === 'active' && (
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                className="w-full min-[321px]:w-auto cursor-pointer transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98]"
                                onClick={() => setDeletingLoan(loan)}
                              >
                                <Trash2 className="size-3.5" />
                                Eliminar
                              </Button>
                            )}
                          </>
                        )}
                      </div>

                      {/* Cuotas de interés */}
                      {loan.scheme === 'simple' && (
                        <div className="mt-3.5 rounded-lg border border-border/40 bg-muted/15 p-3.5">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                              Cuotas de interés
                            </p>
                            <span className="text-xs text-muted-foreground tabular-nums">
                              {loan.installments.length}{' '}
                              {loan.installments.length === 1 ? 'cuota' : 'cuotas'}
                            </span>
                          </div>
                          {loan.installments.length === 0 ? (
                            <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">
                              Aún no hay cuotas generadas.
                            </p>
                          ) : (
                            <ul className="mt-2.5 divide-y divide-border/30">
                              {loan.installments.map((installment) => (
                                <li
                                  key={installment.number}
                                  className="flex items-center justify-between py-1.5 text-xs sm:text-sm"
                                >
                                  <div className="flex items-center gap-2 tabular-nums text-muted-foreground">
                                    <span>{formatDateOnly(installment.dueDate)}</span>
                                    {installment.paid && (
                                      <span className="rounded-full bg-success/10 px-2 py-0.5 text-[10px] font-medium text-success">
                                        Pagada
                                      </span>
                                    )}
                                  </div>
                                  <span className="font-semibold tabular-nums text-foreground">
                                    {formatAmount(installment.amount)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* Historial de abonos */}
                      <div className="mt-3.5 rounded-lg border border-border/40 bg-muted/15 p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                            Historial de abonos
                          </p>
                          {loan.scheme === 'simple' && (
                            <p className="text-xs text-muted-foreground">
                              Intereses pagados:{' '}
                              <span className="font-semibold tabular-nums text-foreground">
                                {formatAmount(loan.interestPaid)}
                              </span>
                            </p>
                          )}
                        </div>
                        {loan.payments.length === 0 ? (
                          <p className="mt-1.5 text-xs sm:text-sm text-muted-foreground">
                            Sin abonos registrados.
                          </p>
                        ) : (
                          <ul className="mt-2.5 divide-y divide-border/30">
                            {loan.payments.map((payment) => (
                              <li
                                key={payment.id}
                                className="flex items-center justify-between py-2 text-xs sm:text-sm"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {payment.type === 'interest' ? 'Interés' : 'Capital'}
                                  </span>
                                  <span className="tabular-nums text-muted-foreground">
                                    {formatDateOnly(payment.paidOn)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <span className="font-semibold tabular-nums text-foreground">
                                    {formatAmount(payment.amount)}
                                  </span>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    className="cursor-pointer text-muted-foreground transition-colors hover:text-destructive active:scale-95"
                                    onClick={() =>
                                      setVoidingPayment({ loanId: loan.id, payment })
                                    }
                                    title="Anular pago"
                                  >
                                    <Undo2 className="size-3" />
                                    <span className="hidden sm:inline">Anular</span>
                                  </Button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </main>

      <PaymentFormDialog
        loan={paymentLoan}
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
      />
      <EditBorrowerFormDialog
        borrower={borrower ?? null}
        open={editBorrowerOpen}
        onOpenChange={setEditBorrowerOpen}
      />
      <LoanFormDialog
        borrower={borrower ?? null}
        loan={editingLoan}
        open={Boolean(editingLoan)}
        onOpenChange={(open) => {
          if (!open) {
            setEditingLoan(null)
          }
        }}
      />
      <ConfirmDialog
        open={Boolean(deletingLoan)}
        onOpenChange={(open) => {
          if (!open) {
            setDeletingLoan(null)
          }
        }}
        title="Eliminar préstamo"
        description="Se quitará del perfil y del panel. Esta acción no se puede deshacer."
        confirmLabel="Eliminar préstamo"
        pendingLabel="Eliminando…"
        onConfirm={handleDeleteLoan}
      />
      <ConfirmDialog
        open={Boolean(voidingPayment)}
        onOpenChange={(open) => {
          if (!open) {
            setVoidingPayment(null)
          }
        }}
        title="Anular pago"
        description={
          voidingPayment
            ? `Se anulará el pago de ${formatAmount(voidingPayment.payment.amount)} del ${formatDateOnly(
              voidingPayment.payment.paidOn,
            )}. Se recalcularán saldo, intereses y estado.`
            : ''
        }
        confirmLabel="Anular pago"
        pendingLabel="Anulando…"
        onConfirm={handleVoidPayment}
      />
    </div>
  )
}
