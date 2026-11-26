import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiErrorMessage } from '@/features/borrowers/errors'
import { formatAmount } from '@/features/borrowers/format'
import { useRegisterPayment } from '@/features/borrowers/hooks'
import { paymentFormSchema, type PaymentFormValues } from '@/features/borrowers/schemas'
import type { LoanSummary } from '@/features/borrowers/types'

const EMPTY_FORM: PaymentFormValues = {
  amount: '',
  paidOn: '',
}

type Props = {
  loan: LoanSummary | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function PaymentFormDialog({ loan, open, onOpenChange }: Props) {
  const { mutateAsync: savePayment, reset: resetMutation } = useRegisterPayment()
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: EMPTY_FORM,
  })

  useEffect(() => {
    if (open && loan) {
      reset(EMPTY_FORM)
      resetMutation()
    }
  }, [open, loan, reset, resetMutation])

  const onSubmit = handleSubmit(async (values) => {
    if (!loan) {
      return
    }

    if (Number(values.amount) > Number(loan.balance)) {
      setError('amount', { message: 'El monto no puede superar el saldo' })
      return
    }

    try {
      await savePayment({
        loanId: loan.id,
        input: { type: 'capital', ...values },
      })
      onOpenChange(false)
    } catch (error) {
      setError('root', {
        message: apiErrorMessage(error, 'No se pudo registrar el abono'),
      })
    }
  })

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-heading text-xl font-semibold tracking-tight">
                Registrar abono de capital
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                Abono a un préstamo sin interés.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Cerrar"
                className="-mr-1 -mt-1 text-muted-foreground"
              >
                <X />
              </Button>
            </Dialog.Close>
          </div>

          <form onSubmit={onSubmit} noValidate className="mt-6 space-y-4">
            <p className="text-field-help rounded-lg bg-muted px-3 py-2">
              Saldo actual: <span className="font-semibold tabular-nums">{formatAmount(loan?.balance ?? '0.00')}</span>
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="payment-amount">Monto del abono</Label>
              <Input
                id="payment-amount"
                inputMode="decimal"
                placeholder="250.50"
                aria-invalid={Boolean(errors.amount)}
                {...register('amount')}
              />
              {errors.amount && (
                <p className="text-[0.8125rem] text-destructive">{errors.amount.message}</p>
              )}
              <Button
                type="button"
                variant="link"
                size="sm"
                className="px-0"
                onClick={() => setValue('amount', loan?.balance ?? '', { shouldValidate: true })}
              >
                Usar saldo total
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="payment-date">Fecha del pago</Label>
              <Input
                id="payment-date"
                type="date"
                aria-invalid={Boolean(errors.paidOn)}
                {...register('paidOn')}
              />
              {errors.paidOn && (
                <p className="text-[0.8125rem] text-destructive">{errors.paidOn.message}</p>
              )}
            </div>

            {errors.root?.message && <Alert>{errors.root.message}</Alert>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Registrar abono
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
