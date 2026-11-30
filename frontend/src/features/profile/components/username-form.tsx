import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { authClient } from '@/lib/auth-client'
import { profileErrorMessage } from '../errors'
import { profileUsernameSchema, type ProfileUsernameValues } from '../schemas'

type Props = {
  currentUsername: string
}

export function UsernameForm({ currentUsername }: Props) {
  const [success, setSuccess] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<ProfileUsernameValues>({
    resolver: zodResolver(profileUsernameSchema),
    defaultValues: { username: currentUsername },
  })

  useEffect(() => {
    if (currentUsername) {
      reset({ username: currentUsername })
    }
  }, [currentUsername, reset])

  const onSubmit = handleSubmit(async (values) => {
    setSuccess(null)
    clearErrors('root')

    const { error } = await authClient.updateUser({
      username: values.username,
      name: values.username,
    })

    if (error) {
      setError('root', {
        message: profileErrorMessage(error, 'No se pudo cambiar el usuario'),
      })
      return
    }

    setSuccess('Usuario actualizado. La próxima vez ingresa con el nuevo nombre.')
  })

  return (
    <form onSubmit={onSubmit} noValidate className="mt-5 space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="profile-username">Nombre de usuario</Label>
        <Input
          id="profile-username"
          autoComplete="username"
          aria-invalid={Boolean(errors.username)}
          {...register('username')}
        />
        <p className="text-field-help">
          Entre 3 y 30 caracteres. Solo letras, números, puntos y guiones bajos.
        </p>
        {errors.username && (
          <p className="text-[0.8125rem] text-destructive">{errors.username.message}</p>
        )}
      </div>

      {errors.root?.message && <Alert>{errors.root.message}</Alert>}
      {success && (
        <p
          role="status"
          className="rounded-lg border border-primary/30 bg-primary/10 px-3 py-2 text-[0.8125rem] text-primary"
        >
          {success}
        </p>
      )}

      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting && <Loader2 className="size-4 animate-spin" />}
        {isSubmitting ? 'Guardando…' : 'Cambiar usuario'}
      </Button>
    </form>
  )
}
