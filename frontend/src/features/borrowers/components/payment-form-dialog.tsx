import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { SelectMenu } from '@/components/ui/select-menu'
import { apiErrorMessage } from '@/features/borrowers/errors'
import { formatAmount } from '@/features/borrowers/format'
import { useRegisterPayment } from '@/features/borrowers/hooks'
import { paymentFormSchema, type PaymentFormValues } from '@/features/borrowers/schemas'
import type { LoanSummary } from '@/features/borrowers/types'

const EMPTY_FORM: PaymentFormValues = {
  type: 'capital',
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
    control,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentFormSchema),
    defaultValues: EMPTY_FORM,
  })

  const paymentType = useWatch({ control, name: 'type' })

  useEffect(() => {
    if (open && loan) {
      reset({
        ...EMPTY_FORM,
        type: Number(loan.balance) > 0 ? 'capital' : 'interest',
      })
      resetMutation()
    }
  }, [open, loan, reset, resetMutation])

  const isInterest = paymentType === 'interest'
  const limit = isInterest ? (loan?.interestOwed ?? '0.00') : (loan?.balance ?? '0.00')
  const limitLabel = isInterest ? 'El interés adeudado' : 'El saldo'
  const options = [
    { value: 'capital', label: 'Abono de capital' },
    ...(loan?.scheme === 'simple'
      ? [{ value: 'interest', label: 'Pago de interés' }]
      : []),
  ]

  const onSubmit = handleSubmit(async (values) => {
    if (!loan) {
      return
    }

    if (Number(values.amount) > Number(limit)) {
      setError('amount', { message: `El monto no puede superar ${limitLabel.toLowerCase()}` })
      return
    }

    try {
      await savePayment({
        loanId: loan.id,
        input: values,
      })
      onOpenChange(false)
    } catch (error) {
      setError('root', {
        message: apiErrorMessage(error, 'No se pudo registrar el pago'),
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
                Registrar pago
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                Abona capital, paga intereses o ambos por separado.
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
            <div className="space-y-1.5">
              <Label htmlFor="payment-type">Tipo de pago</Label>
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <SelectMenu
                    id="payment-type"
                    value={field.value}
                    onValueChange={field.onChange}
                    options={options}
                  />
                )}
              />
            </div>

            <p className="text-field-help rounded-lg bg-muted px-3 py-2">
              {limitLabel}:{' '}
              <span className="font-semibold tabular-nums">{formatAmount(limit)}</span>
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="payment-amount">Monto del pago</Label>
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
                onClick={() => setValue('amount', limit, { shouldValidate: true })}
              >
                Usar total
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
                Registrar pago
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
