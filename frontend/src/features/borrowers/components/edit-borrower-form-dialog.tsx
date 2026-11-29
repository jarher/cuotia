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
import { useUpdateBorrower } from '@/features/borrowers/hooks'
import {
  editBorrowerFormSchema,
  type EditBorrowerFormValues,
} from '@/features/borrowers/schemas'
import type { BorrowerSummary } from '@/features/borrowers/types'

const EMPTY_FORM: EditBorrowerFormValues = {
  name: '',
  phone: '',
}

type Props = {
  borrower: BorrowerSummary | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function EditBorrowerFormDialog({ borrower, open, onOpenChange }: Props) {
  const {
    mutateAsync: saveBorrower,
    reset: resetMutation,
  } = useUpdateBorrower()
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<EditBorrowerFormValues>({
    resolver: zodResolver(editBorrowerFormSchema),
    defaultValues: EMPTY_FORM,
  })

  useEffect(() => {
    if (open && borrower) {
      reset({ name: borrower.name, phone: borrower.phone ?? '' })
      resetMutation()
    }
  }, [open, borrower, reset, resetMutation])

  const onSubmit = handleSubmit(async (values) => {
    if (!borrower) {
      return
    }

    try {
      await saveBorrower({
        borrowerId: borrower.id,
        input: {
          name: values.name,
          phone: values.phone.trim() || null,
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
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100svh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-border bg-card p-6 shadow-2xl sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-heading text-xl font-semibold tracking-tight">
                Editar prestatario
              </Dialog.Title>
              <Dialog.Description className="text-subtitle mt-1.5">
                Corrige el nombre o el teléfono. El historial se conserva.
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
              <Label htmlFor="edit-borrower-name">Nombre</Label>
              <Input
                id="edit-borrower-name"
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
                {...register('name')}
              />
              {errors.name && (
                <p className="text-[0.8125rem] text-destructive">{errors.name.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-borrower-phone">Teléfono (opcional)</Label>
              <Input
                id="edit-borrower-phone"
                type="tel"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phone)}
                {...register('phone')}
              />
              {errors.phone && (
                <p className="text-[0.8125rem] text-destructive">{errors.phone.message}</p>
              )}
              <p className="text-field-help">Déjalo vacío para quitar el teléfono.</p>
            </div>

            {errors.root?.message && <Alert>{errors.root.message}</Alert>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="size-4 animate-spin" />}
                Guardar cambios
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
