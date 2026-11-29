import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { apiErrorMessage } from '@/features/borrowers/errors'
import { useAddLoan, useUpdateLoan } from '@/features/borrowers/hooks'
import { loanFormSchema, type LoanFormValues } from '@/features/borrowers/schemas'
import type { BorrowerSummary, LoanSummary } from '@/features/borrowers/types'
import { LoanOptions } from './loan-options'

const EMPTY_FORM: LoanFormValues = {
  scheme: 'none',
  principal: '',
  interestRate: '',
  loanDate: '',
  dueDate: '',
}

type Props = {
  borrower: BorrowerSummary | null
  loan?: LoanSummary | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function LoanFormDialog({ borrower, loan, open, onOpenChange }: Props) {
  const borrowerId = borrower?.id
  const isEditing = Boolean(loan)
  const {
    mutateAsync: add,
    reset: resetAddMutation,
  } = useAddLoan()
  const {
    mutateAsync: update,
    reset: resetUpdateMutation,
  } = useUpdateLoan()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LoanFormValues>({
    resolver: zodResolver(loanFormSchema),
    defaultValues: EMPTY_FORM,
  })

  const scheme = useWatch({ control, name: 'scheme' })

  useEffect(() => {
    if (open && borrowerId) {
      reset(
        loan
          ? {
              scheme: loan.scheme,
              principal: loan.principal,
              interestRate: loan.interestRate ?? '',
              loanDate: loan.loanDate,
              dueDate: loan.dueDate ?? '',
            }
          : EMPTY_FORM,
      )
      resetAddMutation()
      resetUpdateMutation()
    }
  }, [open, borrowerId, loan, reset, resetAddMutation, resetUpdateMutation])

  const onSubmit = handleSubmit(async (values) => {
    if (!borrowerId) {
      return
    }

    const input = {
      scheme: values.scheme,
      interestRate: values.scheme === 'simple' ? values.interestRate : undefined,
      principal: values.principal,
      loanDate: values.loanDate,
      dueDate: values.dueDate || undefined,
    }

    try {
      if (loan) {
        await update({ loanId: loan.id, input })
      } else {
        await add({ borrowerId, input })
      }
      onOpenChange(false)
    } catch (error) {
      setError('root', {
        message: apiErrorMessage(
          error,
          isEditing ? 'No se pudo editar el préstamo' : 'No se pudo agregar el préstamo',
        ),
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
                {isEditing
                  ? `Editar préstamo de ${borrower?.name ?? ''}`
                  : `Agregar préstamo a ${borrower?.name ?? ''}`}
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                {isEditing
                  ? 'Corrige los datos del préstamo. Solo se permite si no tiene pagos.'
                  : 'Suma capital vigente a este prestatario.'}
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
            <LoanOptions
              idPrefix="loan"
              value={scheme}
              onValueChange={(value) => setValue('scheme', value)}
              invalid={Boolean(errors.scheme)}
            />

            <div className="space-y-1.5">
              <Label htmlFor="loan-principal">Capital</Label>
              <Input
                id="loan-principal"
                inputMode="decimal"
                placeholder="250.50"
                aria-invalid={Boolean(errors.principal)}
                {...register('principal')}
              />
              {errors.principal && (
                <p className="text-[0.8125rem] text-destructive">{errors.principal.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="loan-date">Fecha del préstamo</Label>
              <Input
                id="loan-date"
                type="date"
                aria-invalid={Boolean(errors.loanDate)}
                {...register('loanDate')}
              />
              {errors.loanDate && (
                <p className="text-[0.8125rem] text-destructive">{errors.loanDate.message}</p>
              )}
            </div>

            {scheme === 'simple' && (
              <div className="space-y-1.5">
                <Label htmlFor="loan-interest-rate">Tasa mensual (%)</Label>
                <Input
                  id="loan-interest-rate"
                  inputMode="decimal"
                  placeholder="5.00"
                  aria-invalid={Boolean(errors.interestRate)}
                  {...register('interestRate')}
                />
                {errors.interestRate && (
                  <p className="text-[0.8125rem] text-destructive">
                    {errors.interestRate.message}
                  </p>
                )}
                <p className="text-field-help">Ej. 5 = 5 % mensual.</p>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="loan-due-date">Fecha de pago (opcional)</Label>
              <Input
                id="loan-due-date"
                type="date"
                aria-invalid={Boolean(errors.dueDate)}
                {...register('dueDate')}
              />
              {errors.dueDate && (
                <p className="text-[0.8125rem] text-destructive">{errors.dueDate.message}</p>
              )}
              <p className="text-field-help">Déjala vacía para fecha libre.</p>
            </div>

            <p className="text-field-help rounded-lg bg-muted px-3 py-2">
              {scheme === 'simple'
                ? 'La tasa se mantiene fija. Las cuotas se calculan sobre el saldo de capital de cada mes.'
                : 'Sin interés · Puedes indicar cuándo cobrar el capital.'}
            </p>

            {errors.root?.message && <Alert>{errors.root.message}</Alert>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                {isEditing ? 'Guardar cambios' : 'Guardar préstamo'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
