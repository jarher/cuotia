import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { PasswordField } from '@/features/auth/components/password-field'
import { authClient } from '@/lib/auth-client'
import { profileErrorMessage } from '../errors'
import { usePasswordChangeLock } from '../password-change-lock'
import { changePasswordSchema, type ChangePasswordValues } from '../schemas'

export function PasswordForm() {
  const locked = usePasswordChangeLock((state) => state.locked)
  const startPasswordChangeLock = usePasswordChangeLock((state) => state.start)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    },
  })

  const onSubmit = handleSubmit(async (values) => {
    clearErrors()

    const { error } = await authClient.changePassword({
      currentPassword: values.currentPassword,
      newPassword: values.newPassword,
      revokeOtherSessions: true,
    })

    if (error) {
      const message = profileErrorMessage(error, 'No se pudo cambiar la contraseña')

      if (error.code === 'INVALID_PASSWORD') {
        setError('currentPassword', { type: 'server', message })
        setFocus('currentPassword')
        return
      }

      setError('root', { message })
      return
    }

    reset()
    startPasswordChangeLock()
  })

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="profile-current-password">Contraseña actual</Label>
        <PasswordField
          id="profile-current-password"
          autoComplete="current-password"
          aria-invalid={Boolean(errors.currentPassword)}
          aria-describedby={
            errors.currentPassword ? 'profile-current-password-error' : undefined
          }
          {...register('currentPassword', {
            onChange: () => clearErrors('currentPassword'),
          })}
        />
        {errors.currentPassword && (
          <p
            id="profile-current-password-error"
            className="text-[0.8125rem] text-destructive"
          >
            {errors.currentPassword.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-new-password">Nueva contraseña</Label>
        <PasswordField
          id="profile-new-password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.newPassword)}
          {...register('newPassword')}
        />
        <p className="text-field-help">Mínimo 8 caracteres.</p>
        {errors.newPassword && (
          <p className="text-[0.8125rem] text-destructive">{errors.newPassword.message}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="profile-confirm-password">Confirmar nueva contraseña</Label>
        <PasswordField
          id="profile-confirm-password"
          autoComplete="new-password"
          aria-invalid={Boolean(errors.confirmPassword)}
          {...register('confirmPassword')}
        />
        {errors.confirmPassword && (
          <p className="text-[0.8125rem] text-destructive">{errors.confirmPassword.message}</p>
        )}
      </div>

      {errors.root?.message && <Alert>{errors.root.message}</Alert>}

      <Button type="submit" disabled={isSubmitting || locked}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        {isSubmitting ? 'Guardando…' : 'Cambiar contraseña'}
      </Button>
    </form>
  )
}
