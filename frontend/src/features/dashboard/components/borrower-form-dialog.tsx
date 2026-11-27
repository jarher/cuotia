import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, X } from 'lucide-react'
import { Dialog } from 'radix-ui'
import { useEffect } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { apiErrorMessage } from '@/features/borrowers/errors'
import { useCreateBorrower } from '@/features/borrowers/hooks'
import {
  borrowerFormSchema,
  type BorrowerFormValues,
} from '@/features/borrowers/schemas'

const EMPTY_FORM: BorrowerFormValues = {
  name: '',
  phone: '',
  scheme: 'none',
  principal: '',
  interestRate: '',
  loanDate: '',
  dueDate: '',
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function BorrowerFormDialog({ open, onOpenChange }: Props) {
  const {
    mutateAsync: saveBorrower,
    reset: resetMutation,
  } = useCreateBorrower()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<BorrowerFormValues>({
    resolver: zodResolver(borrowerFormSchema),
    defaultValues: EMPTY_FORM,
  })

  const scheme = useWatch({ control, name: 'scheme' })

  useEffect(() => {
    if (open) {
      reset(EMPTY_FORM)
      resetMutation()
    }
  }, [open, reset, resetMutation])

  const onSubmit = handleSubmit(async (values) => {
    try {
      await saveBorrower({
        name: values.name,
        phone: values.phone?.trim() || undefined,
        loan: {
          scheme: values.scheme,
          interestRate: values.scheme === 'simple' ? values.interestRate : undefined,
          principal: values.principal,
          loanDate: values.loanDate,
          dueDate: values.dueDate || undefined,
        },
      })
      onOpenChange(false)
    } catch (error) {
      setError('root', {
        message: apiErrorMessage(error, 'No se pudo guardar el prestatario'),
      })
    }
  })

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-heading text-xl font-semibold tracking-tight">
                Nuevo prestatario
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                Registra sus datos y el capital que le prestas.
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
              <Label htmlFor="borrower-name">Nombre</Label>
              <Input
                id="borrower-name"
                autoComplete="name"
                placeholder="ej. Carlos Pérez"
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
              {errors.name && (
                <p className="text-[0.8125rem] text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="borrower-phone">Teléfono (opcional)</Label>
              <Input
                id="borrower-phone"
                type="tel"
                autoComplete="tel"
                placeholder="ej. 300 123 4567"
                aria-invalid={Boolean(errors.phone)}
                {...register('phone')}
              />
              {errors.phone && (
                <p className="text-[0.8125rem] text-destructive">{errors.phone.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="borrower-scheme">Esquema</Label>
              <Select
                id="borrower-scheme"
                aria-invalid={Boolean(errors.scheme)}
                {...register('scheme')}
              >
                <option value="none">Sin interés</option>
                <option value="simple">Interés simple mensual</option>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="borrower-principal">Capital prestado</Label>
                <Input
                  id="borrower-principal"
                  inputMode="decimal"
                  placeholder="1000.00"
                  aria-invalid={Boolean(errors.principal)}
                  {...register('principal')}
                />
                {errors.principal && (
                  <p className="text-[0.8125rem] text-destructive">{errors.principal.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="borrower-loan-date">Fecha del préstamo</Label>
                <Input
                  id="borrower-loan-date"
                  type="date"
                  aria-invalid={Boolean(errors.loanDate)}
                  {...register('loanDate')}
                />
                {errors.loanDate && (
                  <p className="text-[0.8125rem] text-destructive">{errors.loanDate.message}</p>
                )}
              </div>
            </div>

            {scheme === 'simple' && (
              <div className="space-y-1.5">
                <Label htmlFor="borrower-interest-rate">Tasa mensual (%)</Label>
                <Input
                  id="borrower-interest-rate"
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
              <Label htmlFor="borrower-due-date">Fecha de pago (opcional)</Label>
              <Input
                id="borrower-due-date"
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
                Guardar prestatario
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
